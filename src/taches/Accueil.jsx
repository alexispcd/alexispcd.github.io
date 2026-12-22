import { useCallback, useEffect, useRef, useState } from 'react'
import { keyframes } from '@emotion/react'
import { DndContext, DragOverlay, closestCenter, pointerWithin } from '@dnd-kit/core'
import { SPACE_BAS, radius, space } from '../styles/tokens'
import { DOUX, DURATION, EASE, transitionDouce } from '../styles/motion'
import { DUREES } from '../lib/durees'
import { texteErreur } from '../lib/reseau'
import { useAppNavigate } from '../hooks/useAppNavigate'
import { HEADER_HEIGHT, HAUT_BARRE } from '../components/AppHeader'
import CarteSysteme from '../components/CarteSysteme'
import BarreAttente from '../ui/BarreAttente'
import FeuilleFlottante from '../ui/FeuilleFlottante'
import { sansMouvement } from '../ui/appui'
import { consommerFinChargement } from '../ui/finChargement'
import { useAction } from '../ui/useAction'
import { useFinAttente } from '../ui/useFinAttente'
import { useMessage } from '../ui/useMessage'
import { useRouvrir } from '../ui/useRouvrir'
import { REBOND, useTirerActualiser } from '../ui/useTirerActualiser'
import ActualiserBarre from '../ui/ActualiserBarre'
import { OMBRE_SOULEVEE, TRANSFORM_SOULEVE, animationRetour, soulever, useCapteursGlisser } from '../ui/glisser'
import { useReduireAnimations } from '../ui/useReduireAnimations'
import EnTete from './EnTete'
import LigneTriable from './LigneTriable'
import CibleJour from './CibleJour'
import CaseTache from './CaseTache'
import SaisieJour from './SaisieJour'
import FeuilleModifier from './FeuilleModifier'
import Points from './Points'
import { useFlip } from './useFlip'
import { aujourdhuiLocal, deplacerLocal, pointsDe, resumeTache, sectionsParJour } from './jours'
import { depotFinal, estIdJour, jourDe, lacher as lacherDans, ordreDe, placeDe, survoler } from './glisser'
import { gardee, lireTaches as lire } from './liste'
import { deplacerTache, modifierTache, rouvrirTache, supprimerTache, terminerTache } from './donnees'
import Boite from '../ui/Boite'
import Texte from '../ui/Texte'

const fondu = keyframes`from { opacity: 0; } to { opacity: 1; }`

// Une tâche cochée se barre sur place, puis descend en bas de son jour après ce délai.
const DELAI_DESCENTE = 600

// Annonces du glisser pour le lecteur d'écran.
const annonces = (parId) => {
  const titre = (id) => parId.get(id)?.title ?? 'la tâche'
  return {
    onDragStart: ({ active }) => `${titre(active.id)} attrapée.`,
    onDragOver: ({ over }) => (over ? `Au-dessus de ${estIdJour(over.id) ? 'ce jour' : titre(over.id)}.` : 'Hors de la liste.'),
    onDragEnd: ({ active, over }) => (over ? `${titre(active.id)} posée.` : `${titre(active.id)} reposée à sa place.`),
    onDragCancel: () => 'Déplacement annulé.',
  }
}

const attendre = (ms) => new Promise((resolve) => { setTimeout(resolve, ms) })

/**
 * Accueil : barre fixe « Tâches » (Réglages dans les trois points), une carte par jour,
 * d'aujourd'hui au dernier jour qui a une tâche, avec en bas de chaque jour un champ
 * pour ajouter une tâche (SaisieJour). Toucher une tâche ouvre sa feuille d'actions.
 */
const Accueil = () => {
  const navigate = useAppNavigate()
  const { afficher } = useMessage()
  const [etat, setEtat] = useState(() => (gardee.taches
    ? { status: 'ready', taches: gardee.taches, essai: 0 }
    : { status: 'loading', taches: [], essai: 0 }))
  const attente = useFinAttente(etat.status === 'loading')
  const conteneurRef = useRef(null)
  // Tâches cochées ou rouvertes, affichées dans leur nouvel état avant de changer de place.
  const [devance, setDevance] = useState(() => new Map())
  const enCours = useRef(new Set())
  // Feuilles : actions, modifier, supprimer ; la tâche visée reste pendant la fermeture.
  const [feuille, setFeuille] = useState(null)
  const [cible, setCible] = useState(null)
  const [ouvertures, setOuvertures] = useState(0)
  // { saisie, alerte } : saisie de « Modifier la tâche » à remettre après un envoi échoué.
  const [reprise, setReprise] = useState(null)
  const rouvrir = useRouvrir(feuille !== null, DOUX.fermeture)
  const reduire = useReduireAnimations()

  const poser = useCallback((taches) => {
    gardee.taches = taches
    setEtat((e) => ({ ...e, status: 'ready', taches }))
  }, [])

  const relire = useCallback(() => lire().then(poser, (err) => console.error('[taches] relecture', err)), [poser])

  // Tirer la liste vers le bas depuis le haut la relit (échec en Message).
  const { brancher, etat: tirage } = useTirerActualiser({ actualiser: () => lire().then(poser) })
  const brancherConteneur = useCallback((el) => {
    conteneurRef.current = el
    brancher(el)
  }, [brancher])

  useEffect(() => {
    let annule = false
    lire().then(
      (taches) => { if (!annule) poser(taches) },
      (err) => {
        console.error('[taches] chargement', err)
        if (!annule) setEtat((e) => (gardee.taches ? e : { ...e, status: 'error' }))
      },
    )
    return () => { annule = true }
  }, [etat.essai, poser])

  // Retour au premier plan (lendemain matin, app rouverte) : relecture sans barre.
  useEffect(() => {
    const auRetour = () => { if (document.visibilityState === 'visible') relire() }
    document.addEventListener('visibilitychange', auRetour)
    return () => document.removeEventListener('visibilitychange', auRetour)
  }, [relire])

  const remplacer = (tache) => poser((gardee.taches ?? []).map((t) => (t.id === tache.id ? tache : t)))
  const marquer = (id, faite) => setDevance((m) => {
    const suite = new Map(m)
    if (faite === null) suite.delete(id)
    else suite.set(id, faite)
    return suite
  })

  // Cocher : la case se remplit et le titre se barre tout de suite, la ligne descend
  // en bas de son jour un peu après. L'appel part aussitôt ; un échec remet la tâche.
  // Rouvrir : le trait s'efface tout de suite ; le serveur replace la tâche (elle peut
  // changer de jour), donc la ligne attend sa vraie place et ne glisse qu'une fois.
  const cocher = async (tache) => {
    if (enCours.current.has(tache.id)) return
    enCours.current.add(tache.id)
    const faite = tache.status === 'done'
    marquer(tache.id, !faite)
    const appel = (faite ? rouvrirTache(tache.id) : terminerTache(tache.id)).then(
      (valeur) => ({ valeur }),
      (erreur) => ({ erreur }),
    )
    if (faite) {
      const [, { erreur }] = await Promise.all([attendre(DELAI_DESCENTE), appel])
      const liste = erreur ? null : await lire().catch((err) => {
        console.error('[taches] relecture', err)
        return null
      })
      enCours.current.delete(tache.id)
      if (erreur) afficher(texteErreur(erreur, "La tâche n'a pas pu être rouverte. Réessaie."))
      else poser(liste ?? (gardee.taches ?? []).map((t) => (t.id === tache.id ? { ...t, status: 'todo', done_on: null } : t)))
      marquer(tache.id, null)
      return
    }
    await attendre(DELAI_DESCENTE)
    remplacer({ ...tache, status: 'done', done_on: aujourdhuiLocal() })
    marquer(tache.id, null)
    const { valeur, erreur } = await appel
    enCours.current.delete(tache.id)
    if (erreur) {
      remplacer(tache)
      afficher(texteErreur(erreur, "La tâche n'a pas pu être cochée. Réessaie."))
      return
    }
    if (valeur?.tache) remplacer(valeur.tache)
  }

  const { sortir, releve } = useFlip(conteneurRef, etat.taches)

  // Glisser (dnd-kit, comme les Menus de Repas) : appui long, la ligne se soulève et
  // les autres s'écartent pour lui faire place, dans son jour ou dans un autre.
  // L'ordre affiché vit dans `ordre` pendant le glisser (glisser.js).
  const capteurs = useCapteursGlisser()
  const [ordre, setOrdre] = useState(null)
  const ordreRef = useRef(null)
  const [glisse, setGlisse] = useState(null)
  const poserOrdre = (o) => { ordreRef.current = o; setOrdre(o) }
  // Vrai juste après un glisser : le toucher qui le termine n'ouvre pas la tâche.
  const juste = useRef(false)
  const bloquerClic = () => {
    juste.current = true
    setTimeout(() => { juste.current = false }, 400)
  }

  // Sous le doigt : une tâche, sinon la plus proche dans la carte du jour survolée
  // (son champ d'ajout compris), sinon la cible la plus proche.
  const collision = (args) => {
    const dedans = pointerWithin(args)
    const tache = dedans.find((c) => !estIdJour(c.id))
    if (tache) return [tache]
    const carte = dedans.find((c) => estIdJour(c.id))
    if (carte) {
      const ids = ordreRef.current?.[jourDe(ordreRef.current, carte.id)] ?? []
      if (ids.length === 0) return [carte]
      return closestCenter({ ...args, droppableContainers: args.droppableContainers.filter((c) => ids.includes(c.id)) })
    }
    return closestCenter(args)
  }

  const debutGlisser = ({ active }) => {
    const o = ordreDe(sectionsParJour(etat.taches, aujourdhuiLocal()))
    poserOrdre(o)
    setGlisse({ id: active.id, depart: placeDe(o, active.id) })
  }
  const survol = ({ active, over }) => {
    if (!over || !ordreRef.current) return
    const r = active.rect.current.translated
    const dessous = Boolean(r && over.rect && r.top + r.height / 2 > over.rect.top + over.rect.height / 2)
    const suite = survoler(ordreRef.current, active.id, over.id, dessous)
    if (suite !== ordreRef.current) poserOrdre(suite)
  }
  const finGlisser = async ({ active, over }) => {
    bloquerClic()
    const depart = glisse?.depart
    const final = over && ordreRef.current ? lacherDans(ordreRef.current, active.id, over.id) : null
    const depot = depotFinal(depart, final && placeDe(final, active.id))
    setGlisse(null)
    if (!depot) {
      poserOrdre(null)
      return
    }
    // La liste est déjà à sa nouvelle place : rien ne doit glisser une seconde fois.
    releve()
    const avant = gardee.taches
    poser(deplacerLocal(avant, active.id, depot.jour, depot.avant, aujourdhuiLocal()))
    poserOrdre(null)
    try {
      await deplacerTache(active.id, depot.jour, depot.avant)
      relire()
    } catch (e) {
      poser(avant)
      afficher(texteErreur(e, "La tâche n'a pas pu être déplacée. Réessaie."))
    }
  }
  const annulerGlisser = () => {
    bloquerClic()
    setGlisse(null)
    poserOrdre(null)
  }

  const modification = useAction({
    attente: 'Enregistrement de la tâche',
    duree: DUREES.enregistrement,
    echec: "La tâche n'a pas pu être enregistrée. Réessaie.",
  })
  const suppression = useAction({
    attente: 'Suppression de la tâche',
    duree: DUREES.actionCourte,
    echec: "La tâche n'a pas pu être supprimée. Réessaie.",
  })

  const ouvrir = (tache) => {
    if (juste.current) return
    setCible(tache)
    setFeuille('actions')
  }

  const ouvrirModifier = (aRemettre = null) => {
    setReprise(aRemettre)
    setOuvertures((n) => n + 1)
    setFeuille('modifier')
  }

  const enregistrer = async (champs, saisie) => {
    const tache = cible
    const { ok, valeur, message } = await modification.lancer(() => modifierTache(tache.id, champs))
    if (!ok) {
      rouvrir(() => {
        setCible(tache)
        ouvrirModifier({ saisie, alerte: message })
      })
      return
    }
    if (valeur?.tache) remplacer(valeur.tache)
    relire()
  }

  const supprimer = async () => {
    const id = cible.id
    const { ok } = await suppression.lancer(() => supprimerTache(id))
    if (!ok) return
    // La ligne s'efface et se replie, puis quitte la liste : rien ne saute.
    await sortir(id)
    poser((gardee.taches ?? []).filter((t) => t.id !== id))
    relire()
  }

  // Après la barre de chargement, la liste arrive en fondu (comme une Page).
  const [apresChargement, setApresChargement] = useState(false)
  if (!attente.visible && etat.status !== 'loading' && !apresChargement && consommerFinChargement()) setApresChargement(true)

  const entete = (
    <EnTete
      titre="Tâches"
      actions={[{ label: 'Réglages', onClick: () => navigate('/reglages', { direction: 'forward' }) }]}
    />
  )

  if (attente.visible) {
    return (
      <>
        {entete}
        <Boite sx={{ height: '100%', pt: HAUT_BARRE }}>
          <BarreAttente place="page" duree={DUREES.chargementPage} {...attente} />
        </Boite>
      </>
    )
  }

  const aujourdhui = aujourdhuiLocal()
  const toutes = sectionsParJour(etat.taches, aujourdhui)
  // Pendant un glisser, chaque jour montre l'ordre du glisser (une tâche peut y être entrée).
  const parId = new Map(etat.taches.map((t) => [t.id, t]))
  const sections = ordre
    ? toutes.map((s) => ({ ...s, taches: (ordre[s.jour] ?? []).map((id) => parId.get(id)).filter(Boolean) }))
    : toutes
  const tacheGlissee = glisse ? parId.get(glisse.id) : null
  // La tâche de la feuille, à jour si la liste a changé depuis l'ouverture.
  const tacheCible = cible ? (etat.taches.find((t) => t.id === cible.id) ?? cible) : null
  const actionsCible = tacheCible ? [
    { libelle: 'Modifier la tâche', onClick: () => ouvrirModifier() },
    ...(tacheCible.status === 'done' ? [{ libelle: 'Rouvrir la tâche', onClick: () => cocher(tacheCible) }] : []),
    { libelle: 'Supprimer la tâche', onClick: () => setFeuille('supprimer') },
  ] : []

  return (
    <DndContext
      sensors={capteurs}
      collisionDetection={collision}
      autoScroll={{ threshold: { x: 0, y: 0.15 }, acceleration: 12 }}
      accessibility={{
        announcements: annonces(parId),
        screenReaderInstructions: {
          draggable: 'Appui long pour attraper cette tâche, puis glisse-la à une autre place ou sur un autre jour.',
        },
      }}
      onDragStart={debutGlisser}
      onDragOver={survol}
      onDragEnd={finGlisser}
      onDragCancel={annulerGlisser}
    >
    {entete}
    <Boite ref={brancherConteneur} sx={{
      height: '100%', overflowY: 'auto', overscrollBehavior: 'contain', display: 'flex', flexDirection: 'column',
      animation: apresChargement ? `${fondu} ${DURATION.fade}ms ${EASE}` : undefined,
      ...sansMouvement(),
    }}>
      <ActualiserBarre etat={tirage} sx={{ position: 'fixed', zIndex: 1100, top: `calc(env(safe-area-inset-top, 0px) + ${HEADER_HEIGHT + 8}px)` }} />
      <Boite sx={{
        // Un pixel de plus que la zone : elle rebondit toujours, le tirage se voit.
        flex: '1 0 auto', minHeight: REBOND, display: 'flex', flexDirection: 'column', gap: space[24],
        px: space[16], pt: `calc(${HAUT_BARRE} + ${space[16]})`, pb: `calc(${SPACE_BAS} + 8px)`,
      }}>
        <BarreAttente place="carte" {...modification.barre} />
        <BarreAttente place="carte" {...suppression.barre} />

        {etat.status === 'error' ? (
          <CarteSysteme
            titre="Impossible de charger tes tâches"
            phrase="Les données n'ont pas pu être chargées."
            bouton="Réessayer"
            onClick={() => setEtat((e) => ({ ...e, status: 'loading', essai: e.essai + 1 }))}
          />
        ) : sections.map(({ jour, nom, date, taches }) => {
          // Carte qui reçoit une tâche venue d'un autre jour : entourée ink.
          const estCible = glisse && glisse.depart?.jour !== jour && taches.some((t) => t.id === glisse.id)
          return (
            <Boite key={jour} component="section" data-flip={`jour-${jour}`} sx={{ display: 'flex', flexDirection: 'column', gap: space[8] }}>
              <Texte variant="titre-section" component="h2" sx={{ display: 'flex', alignItems: 'baseline', gap: space[8] }}>
                {nom}
                <Texte component="span" variant="secondaire" sx={{ color: 'muted' }}>{date}</Texte>
              </Texte>
              <CibleJour
                jour={jour}
                ids={taches.map((t) => t.id)}
                sx={{ position: 'relative', isolation: 'isolate', display: 'flex', flexDirection: 'column', py: space[4] }}
              >
                {/* Fond de la carte hors du flux : sa hauteur suit les lignes en douceur sans
                    pousser ce qui la suit, qui glisse déjà de son côté. */}
                <Boite
                  aria-hidden
                  data-flip-hauteur={jour}
                  sx={{
                    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: -1,
                    bgcolor: 'surface', borderRadius: radius.card,
                    outline: '2px solid',
                    outlineColor: estCible ? 'ink' : 'transparent',
                    outlineOffset: '-2px',
                    transition: transitionDouce('outline-color', DOUX.fondu),
                    ...sansMouvement(),
                  }}
                />
                {taches.map((t, i) => (
                  <LigneTriable
                    key={t.id}
                    tache={t}
                    attrapable={t.status === 'todo' && !devance.has(t.id)}
                    faite={devance.get(t.id) ?? t.status === 'done'}
                    premiere={i === 0}
                    onCocher={() => cocher(t)}
                    onOuvrir={() => ouvrir(t)}
                  />
                ))}
                <SaisieJour jour={jour} nomJour={nom} premiere={taches.length === 0} onAjoutee={relire} />
              </CibleJour>
            </Boite>
          )
        })}
      </Boite>

      <DragOverlay dropAnimation={animationRetour(!reduire)} zIndex={1150}>
        {tacheGlissee && (
          <Boite sx={{
            height: '100%', boxSizing: 'border-box',
            display: 'flex', alignItems: 'center', gap: '12px', pl: '2px', pr: space[16],
            bgcolor: 'surface', borderRadius: '14px', color: 'ink',
            transform: TRANSFORM_SOULEVE,
            boxShadow: OMBRE_SOULEVEE,
            animation: reduire ? 'none' : `${soulever} 180ms ${EASE}`,
          }}>
            <CaseTache faite={false} decor sx={{ mr: '-8px' }} />
            <Texte variant="corps-fort" sx={{ flex: 1, minWidth: 0 }}>{tacheGlissee.title}</Texte>
            <Points points={pointsDe(tacheGlissee)} />
          </Boite>
        )}
      </DragOverlay>

      <FeuilleFlottante
        douce
        ouverte={feuille === 'actions'}
        onFermer={() => setFeuille(null)}
        libelleAria={tacheCible?.title}
        lignes={actionsCible}
      >
        {tacheCible && (
          <Boite sx={{ display: 'flex', flexDirection: 'column', gap: space[4], py: space[14], px: space[16], textAlign: 'center' }}>
            <Texte variant="corps-fort">{tacheCible.title}</Texte>
            <Texte variant="secondaire" sx={{ color: 'muted' }}>{resumeTache(tacheCible, aujourdhui)}</Texte>
            {tacheCible.notes && (
              <Texte variant="secondaire" sx={{ color: 'muted', whiteSpace: 'pre-wrap', mt: space[4] }}>{tacheCible.notes}</Texte>
            )}
          </Boite>
        )}
      </FeuilleFlottante>

      <FeuilleModifier
        key={ouvertures}
        ouverte={feuille === 'modifier'}
        tache={tacheCible}
        reprise={reprise}
        onFermer={() => setFeuille(null)}
        onEnregistrer={enregistrer}
      />

      <FeuilleFlottante
        douce
        ouverte={feuille === 'supprimer'}
        onFermer={() => setFeuille(null)}
        titre="La tâche sera supprimée pour de bon."
        lignes={[{ libelle: 'Supprimer la tâche', onClick: supprimer }]}
        fermerLibelle="Annuler"
      />
    </Boite>
    </DndContext>
  )
}

export default Accueil
