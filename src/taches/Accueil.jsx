import { Fragment, useCallback, useEffect, useRef, useState } from 'react'
import { Box, Typography } from '@mui/material'
import { keyframes } from '@emotion/react'
import { SPACE_BAS, radius, space } from '../styles/tokens'
import { COURBE_DOUCE, DOUX, DURATION, EASE, transitionDouce } from '../styles/motion'
import { DUREES } from '../lib/durees'
import { texteErreur } from '../lib/reseau'
import { useAppNavigate } from '../hooks/useAppNavigate'
import { HEADER_HEIGHT } from '../components/AppHeader'
import CarteSysteme from '../components/CarteSysteme'
import BarreAttente from '../ui/BarreAttente'
import FeuilleFlottante from '../ui/FeuilleFlottante'
import { sansMouvement } from '../ui/appui'
import { consommerFinChargement } from '../ui/finChargement'
import { useAction } from '../ui/useAction'
import { useFinAttente } from '../ui/useFinAttente'
import { useMessage } from '../ui/useMessage'
import { useTirerActualiser } from '../ui/useTirerActualiser'
import ActualiserBarre from '../ui/ActualiserBarre'
import EnTete from './EnTete'
import LigneTache from './LigneTache'
import RepereDepot from './RepereDepot'
import CaseTache from './CaseTache'
import SaisieJour from './SaisieJour'
import FeuilleModifier from './FeuilleModifier'
import Points from './Points'
import { useGlisser } from './useGlisser'
import { useFlip } from './useFlip'
import { aujourdhuiLocal, deplacerLocal, pointsDe, resumeTache, sectionsParJour } from './jours'
import { gardee, lireTaches as lire } from './liste'
import { deplacerTache, modifierTache, rouvrirTache, supprimerTache, terminerTache } from './donnees'

const fondu = keyframes`from { opacity: 0; } to { opacity: 1; }`
// Ligne soulevée : la copie grossit un peu en se détachant.
const soulever = keyframes`from { transform: scale(1); } to { transform: scale(1.03); }`

// Une tâche cochée se barre sur place, puis descend en bas de son jour après ce délai.
const DELAI_DESCENTE = 600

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
  const [tour, setTour] = useState(0)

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

  const { depuis: flipDepuis, sortir } = useFlip(conteneurRef, etat.taches, tour)

  // Ligne lâchée : elle repart de la place de la copie vers sa place (le point de dépôt,
  // ou la sienne), puis l'appel part.
  const lacher = async (id, rect, depot) => {
    flipDepuis(id, rect)
    setTour((t) => t + 1)
    if (!depot) return
    const avant = gardee.taches
    poser(deplacerLocal(avant, id, depot.jour, depot.avant, aujourdhuiLocal()))
    try {
      await deplacerTache(id, depot.jour, depot.avant)
      relire()
    } catch (e) {
      poser(avant)
      afficher(texteErreur(e, "La tâche n'a pas pu être déplacée. Réessaie."))
    }
  }

  const { poignees, section, appui, glisse, cible: depot, clicIgnore } = useGlisser({ conteneurRef, onLacher: lacher })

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
    if (clicIgnore()) return
    setCible(tache)
    setFeuille('actions')
  }

  const enregistrer = async (champs) => {
    const { ok, valeur } = await modification.lancer(() => modifierTache(cible.id, champs))
    if (!ok) return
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
      <Box sx={{ height: '100%', pt: `${HEADER_HEIGHT}px` }}>
        {entete}
        <BarreAttente place="page" duree={DUREES.chargementPage} {...attente} />
      </Box>
    )
  }

  const aujourdhui = aujourdhuiLocal()
  const sections = sectionsParJour(etat.taches, aujourdhui)
  // La tâche de la feuille, à jour si la liste a changé depuis l'ouverture.
  const tacheCible = cible ? (etat.taches.find((t) => t.id === cible.id) ?? cible) : null
  const actionsCible = tacheCible ? [
    { libelle: 'Modifier la tâche', onClick: () => { setOuvertures((n) => n + 1); setFeuille('modifier') } },
    ...(tacheCible.status === 'done' ? [{ libelle: 'Rouvrir la tâche', onClick: () => cocher(tacheCible) }] : []),
    { libelle: 'Supprimer la tâche', onClick: () => setFeuille('supprimer') },
  ] : []

  return (
    <Box ref={brancherConteneur} sx={{
      height: '100%', overflowY: 'auto', overscrollBehavior: 'contain', display: 'flex', flexDirection: 'column',
      animation: apresChargement ? `${fondu} ${DURATION.fade}ms ${EASE}` : undefined,
      ...sansMouvement(),
    }}>
      {entete}
      <ActualiserBarre etat={tirage} sx={{ position: 'fixed', zIndex: 1100, top: `${HEADER_HEIGHT + 8}px` }} />
      <Box sx={{
        flex: '1 0 auto', display: 'flex', flexDirection: 'column', gap: space[24],
        px: space[16], pt: `calc(${HEADER_HEIGHT}px + ${space[8]})`, pb: `calc(${SPACE_BAS} + 8px)`,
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
          const estCible = glisse && depot?.jour === jour && glisse.jour !== jour
          // Repère du point de dépôt : seulement s'il change la place de la tâche.
          const repere = glisse && depot?.jour === jour
            && (depot.jour !== glisse.depart.jour || depot.avant !== glisse.depart.avant)
            ? depot.avant : undefined
          return (
            <Box key={jour} component="section" data-flip={`jour-${jour}`} sx={{ display: 'flex', flexDirection: 'column', gap: space[8] }}>
              <Typography variant="titre-section" component="h2" sx={{ display: 'flex', alignItems: 'baseline', gap: space[8] }}>
                {nom}
                <Typography component="span" variant="secondaire" sx={{ color: 'muted' }}>{date}</Typography>
              </Typography>
              <Box
                ref={section(jour)}
                sx={{ position: 'relative', isolation: 'isolate', display: 'flex', flexDirection: 'column', py: space[4] }}
              >
                {/* Fond de la carte hors du flux : sa hauteur suit les lignes en douceur sans
                    pousser ce qui la suit, qui glisse déjà de son côté. */}
                <Box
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
                  <Fragment key={t.id}>
                  {repere === t.id && <RepereDepot />}
                  <LigneTache
                    tache={t}
                    faite={devance.get(t.id) ?? t.status === 'done'}
                    premiere={i === 0}
                    enAppui={appui === t.id}
                    souleve={glisse?.tache.id === t.id}
                    poignees={t.status === 'todo' && !devance.has(t.id) ? poignees(t, jour) : {}}
                    onCocher={() => cocher(t)}
                    onOuvrir={() => ouvrir(t)}
                  />
                  </Fragment>
                ))}
                {repere === null && <RepereDepot />}
                <SaisieJour jour={jour} nomJour={nom} premiere={taches.length === 0} onAjoutee={relire} />
              </Box>
            </Box>
          )
        })}
      </Box>

      {glisse && (
        <Box
          aria-hidden
          sx={{
            position: 'fixed', zIndex: 1300, pointerEvents: 'none',
            left: `${glisse.x - glisse.decalageX}px`, top: `${glisse.y - glisse.decalageY}px`,
            width: `${glisse.largeur}px`, height: `${glisse.hauteur}px`, boxSizing: 'border-box',
            display: 'flex', alignItems: 'center', gap: '12px', pl: '2px', pr: space[16],
            bgcolor: 'surface', borderRadius: '14px', outline: '2px solid', outlineColor: 'ink',
            transform: 'scale(1.03)',
            animation: `${soulever} ${DOUX.fondu}ms ${COURBE_DOUCE}`,
            ...sansMouvement(),
          }}
        >
          <CaseTache faite={false} decor sx={{ mr: '-8px' }} />
          <Typography variant="corps-fort" sx={{ flex: 1, minWidth: 0 }}>{glisse.tache.title}</Typography>
          <Points points={pointsDe(glisse.tache)} />
        </Box>
      )}

      <FeuilleFlottante
        douce
        ouverte={feuille === 'actions'}
        onFermer={() => setFeuille(null)}
        libelleAria={tacheCible?.title}
        lignes={actionsCible}
      >
        {tacheCible && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: space[4], py: space[14], px: space[16], textAlign: 'center' }}>
            <Typography variant="corps-fort">{tacheCible.title}</Typography>
            <Typography variant="secondaire" sx={{ color: 'muted' }}>{resumeTache(tacheCible, aujourdhui)}</Typography>
            {tacheCible.notes && (
              <Typography variant="secondaire" sx={{ color: 'muted', whiteSpace: 'pre-wrap', mt: space[4] }}>{tacheCible.notes}</Typography>
            )}
          </Box>
        )}
      </FeuilleFlottante>

      <FeuilleModifier
        key={ouvertures}
        ouverte={feuille === 'modifier'}
        tache={tacheCible}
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
    </Box>
  )
}

export default Accueil
