import { useEffect, useEffectEvent, useId, useState } from 'react'
import { useLocation, useParams } from 'react-router-dom'
import { useAppNavigate } from '../../../hooks/useAppNavigate'
import { PLAN_DISPARU, useQuitterIntrouvable } from '../../../hooks/useQuitterIntrouvable'
import { useConnexionSource } from '../../../hooks/useConnexionSource'
import { HAUT_BARRE } from '../../../components/AppHeader'
import PageEchecChargement from '../../../components/PageEchecChargement'
import { DUREES } from '../../../lib/durees'
import { estIntrouvable } from '../../../lib/reseau'
import { getStatutSources } from '../../../lib/sources'
import {
  archivePlan, countUpcomingOnWatch, deletePlan, getPlan, modifierPlan,
} from '../../../lib/training'
import { space } from '../../../styles/tokens'
import BarreAttente from '../../../ui/BarreAttente'
import BarreBas from '../../../ui/BarreBas'
import Bouton from '../../../ui/Bouton'
import Carte from '../../../ui/Carte'
import FeuilleFlottante from '../../../ui/FeuilleFlottante'
import GardeChangements from '../../../ui/GardeChangements'
import LigneSaisie from '../../../ui/LigneSaisie'
import Page from '../../../ui/Page'
import { useAction } from '../../../ui/useAction'
import { useFinAttente } from '../../../ui/useFinAttente'
import { getSource, nomSource } from '../../../../supabase/functions/_shared/sources/catalog.ts'
import { dateCourseMin } from '../../../../supabase/functions/_shared/training/modification.ts'
import LogoSource from '../../compte/LogoSource'
import { todayISO } from '../constants'
import { ETAPE, donneForme, stepRaison } from '../wizard/draft'
import { EtapeDate, EtapeDistance, EtapeNom } from '../wizard/etapes/EtapesCourse'
import EtapeForme from '../wizard/etapes/EtapeForme'
import EtapeObjectif from '../wizard/etapes/EtapeObjectif'
import EtapeRemarques from '../wizard/etapes/EtapeRemarques'
import { deposerPlan } from '../../../lib/passage'
import { revenir } from '../../../lib/retour'
import {
  brouillonDuPlan, fusionner, lignesModifier, modificationsDe, phraseMontre, phraseRegeneration,
  phraseSuppression, plageDe,
} from './modifier'
import Boite from '../../../ui/Boite'
import Texte from '../../../ui/Texte'

const COMPOSANTS = {
  nom: EtapeNom,
  date: EtapeDate,
  distance: EtapeDistance,
  forme: EtapeForme,
  objectif: EtapeObjectif,
  remarques: EtapeRemarques,
}

const couche = { position: 'absolute', inset: 0 }
const cachee = { ...couche, visibility: 'hidden', pointerEvents: 'none' }

const ECHEC_ENREGISTREMENT = 'Tes changements n\'ont pas pu être enregistrés. Réessaie.'

/** Plan, sources connectées : lus ensemble. Un échec des sources laisse la liste vide. */
const charger = (planId) => Promise.all([
  getPlan(planId),
  getStatutSources()
    .then((s) => s.filter((x) => x.etat === 'connectee').map((x) => x.id))
    .catch((e) => { console.error('[ModifierPlan] sources :', e); return [] }),
])

/**
 * Route /training/plan/:planId/modifier (lot T4) : les réponses de l'assistant d'un plan
 * en cours, une ligne chacune. Toucher une ligne ouvre l'écran de l'assistant sur le même
 * chemin, comme une étape d'historique (state.etape, state.retour = -1) : le chevron et le
 * geste retour reviennent à la liste. Rien n'est écrit avant « Enregistrer », qui passe
 * par regenerate-plan (régénération à partir de la semaine suivante si le changement
 * touche les allures). Archiver et supprimer le plan en cours sont ici.
 */
const ModifierPlanPage = () => {
  const { planId } = useParams()
  const location = useLocation()
  const navigate = useAppNavigate()
  const connexion = useConnexionSource()
  const quitterIntrouvable = useQuitterIntrouvable()
  const raisonId = useId()
  const aujourdhui = todayISO()
  // Dashboard d'où l'on vient (state.retour), /training sinon ; -1 sur un écran ouvert.
  const retourDashboard = typeof location.state?.retour === 'string' ? location.state.retour : '/training'

  const [donnees, setDonnees] = useState(null) // { plan, connectees }
  const [erreur, setErreur] = useState(false)
  const [essai, setEssai] = useState(0)
  const attente = useFinAttente(!donnees && !erreur)

  const [initial, setInitial] = useState(null)
  const [brouillon, setBrouillon] = useState(null)
  const [edition, setEdition] = useState(null) // copie de travail de l'écran ouvert
  const [feuille, setFeuille] = useState(null) // 'source' | 'archiver' | 'supprimer'
  const [surMontre, setSurMontre] = useState(0)
  const [montreTotal, setMontreTotal] = useState(0)
  const [parti, setParti] = useState(false) // enregistrement, archivage ou suppression lancé

  const enregistrement = useAction({ attente: 'Enregistrement de tes changements', duree: DUREES.actionCourte, echec: ECHEC_ENREGISTREMENT })
  const archivage = useAction({ attente: 'Archivage du plan', duree: DUREES.actionCourte, echec: 'Le plan n\'a pas pu être archivé. Réessaie.' })
  const suppression = useAction({ attente: 'Suppression du plan', duree: DUREES.actionCourte, echec: 'Le plan n\'a pas pu être supprimé. Réessaie.' })

  // Lu dans un événement : un écran ouvert change location.state sans rien relire.
  const surCharge = useEffectEvent(([plan, connectees]) => {
    if (plan.status !== 'active' || plan.generation_status !== 'ready') {
      // Plan passé ou en génération : rien à modifier ici.
      navigate(retourDashboard, { replace: true, direction: 'back' })
      return
    }
    const b = brouillonDuPlan(plan)
    setDonnees({ plan, connectees })
    setInitial(b)
    setBrouillon(b)
  })

  useEffect(() => {
    let annule = false
    charger(planId)
      .then((res) => { if (!annule) surCharge(res) })
      .catch((e) => {
        console.error('[ModifierPlan] chargement :', e)
        if (annule) return
        // Plan supprimé : /training, pas le dashboard d'où l'on vient, qui n'existe plus non plus.
        if (estIntrouvable(e)) { quitterIntrouvable('/training', PLAN_DISPARU); return }
        setErreur(true)
      })
    return () => { annule = true }
  }, [planId, essai, quitterIntrouvable])

  const plan = donnees?.plan
  const mods = initial && brouillon ? modificationsDe(initial, brouillon) : {}
  const change = Object.keys(mods).length > 0
  const plage = plan ? plageDe(plan, mods, aujourdhui) : null
  const depuis = plage && plage.from <= plage.last ? plage.from : null

  // Séances déjà sur la montre dans les semaines qui seraient régénérées.
  useEffect(() => {
    if (depuis == null) return undefined
    let annule = false
    countUpcomingOnWatch(planId, depuis)
      .then((n) => { if (!annule) setSurMontre(n) })
      .catch((e) => console.error('[ModifierPlan] montre :', e))
    return () => { annule = true }
  }, [planId, depuis])

  // Séances à venir sur la montre, pour la phrase de suppression.
  useEffect(() => {
    if (feuille !== 'supprimer') return undefined
    let annule = false
    countUpcomingOnWatch(planId)
      .then((n) => { if (!annule) setMontreTotal(n) })
      .catch((e) => console.error('[ModifierPlan] montre :', e))
    return () => { annule = true }
  }, [planId, feuille])

  if (attente.visible) {
    return (
      <Boite sx={{ height: '100%', pt: HAUT_BARRE }}>
        <BarreAttente place="page" duree={DUREES.chargementPage} {...attente} />
      </Boite>
    )
  }
  if (erreur) {
    return (
      <PageEchecChargement
        titre="Impossible de charger ton plan"
        onReessayer={() => { setErreur(false); setEssai((n) => n + 1) }}
      />
    )
  }
  if (!plan || !brouillon) return null

  const connectees = donnees.connectees
  const ctx = { connectees }
  const dateMin = dateCourseMin(aujourdhui)

  // ── Écran de l'assistant ouvert (étape d'historique) ──────────────────────────
  const demande = location.state?.etape
  const etape = demande && COMPOSANTS[demande] && edition ? demande : null

  const ouvrir = (cle) => {
    if (cle == null) { setFeuille('source'); return }
    // Forme : source connectée qui donne la forme, bilan réimporté à l'ouverture.
    const reimport = cle === 'forme' && brouillon.source && connectees.includes(brouillon.source) && donneForme(brouillon.source)
    setEdition(reimport ? { ...brouillon, formeImportee: false } : brouillon)
    navigate(location.pathname, { direction: 'forward', state: { ...location.state, etape: cle, retour: -1 } })
  }

  const fermerEtape = () => navigate(-1, { direction: 'back' })

  const raisonEtape = (() => {
    if (!etape) return null
    if (etape === 'date' && edition.date && edition.date < dateMin) return 'Choisis une date à partir de lundi prochain.'
    return stepRaison(ETAPE[etape], edition, ctx)
  })()

  const validerEtape = () => {
    if (raisonEtape) return
    setBrouillon((b) => fusionner(b, edition, etape))
    fermerEtape()
  }

  const connecter = (id) => connexion.lancer(id, location.pathname)

  // ── Actions ──────────────────────────────────────────────────────────────────
  const enregistrer = async () => {
    setParti(true)
    // Le plan est relu sous la même attente et passé au dashboard, qui arrive rempli
    // et suit la régénération sans seconde barre.
    const { ok } = await enregistrement.lancer(async () => {
      const res = await modifierPlan(planId, mods)
      await getPlan(planId).then(deposerPlan, (e) => console.error('[ModifierPlan] relecture du plan :', e))
      return res
    })
    // Remonte au dashboard d'où l'on vient (lien direct : replace), qui reprend le plan déposé.
    if (ok) revenir(navigate, location, retourDashboard)
    else setParti(false)
  }

  // Archivé ou supprimé : /training montre l'écran sans plan. Venue du dashboard de
  // /training : on y remonte, sinon replace (l'entrée d'avant, un plan supprimé, se
  // quitte d'elle-même).
  const versTraining = () => {
    if (retourDashboard === '/training') revenir(navigate, location, '/training')
    else navigate('/training', { replace: true, direction: 'back' })
  }

  const archiver = async () => {
    setParti(true)
    const { ok } = await archivage.lancer(() => archivePlan(planId))
    if (ok) versTraining()
    else setParti(false)
  }

  const supprimer = async () => {
    setParti(true)
    const { ok } = await suppression.lancer(() => deletePlan(planId))
    if (ok) versTraining()
    else setParti(false)
  }

  const occupe = enregistrement.enCours || archivage.enCours || suppression.enCours || connexion.enCours

  // ── Liste ────────────────────────────────────────────────────────────────────
  const phrase = enregistrement.barre.visible ? null : phraseRegeneration(plage, surMontre)
  // Écran ouvert par-dessus : la barre de la liste (rendue dans body) n'est pas posée.
  const barreListe = change && !etape ? (
    <BarreBas phrase={phrase}>
      {enregistrement.barre.visible
        ? <BarreAttente place="barre" {...enregistrement.barre} sx={{ flex: 1, minWidth: 0 }} />
        : <Bouton variante="ink" onClick={enregistrer} sx={{ flex: 1, minWidth: 0 }}>Enregistrer</Bouton>}
    </BarreBas>
  ) : null

  const liste = (
    <Page bas={barreListe} sx={occupe ? { pointerEvents: 'none' } : undefined}>
      <BarreAttente place="carte" {...archivage.barre} />
      <BarreAttente place="carte" {...suppression.barre} />
      <BarreAttente place="carte" {...connexion.barre} />
      <Texte variant="secondaire" sx={{ color: 'muted' }}>Touche une ligne pour la modifier.</Texte>
      <Carte sansMarge>
        {lignesModifier(initial, brouillon).map((l) => (
          <LigneSaisie
            key={l.cle}
            libelle={l.libelle}
            valeur={l.valeur}
            avant={l.avant}
            gauche={l.cle === 'source' && brouillon.source ? <LogoSource logo={getSource(brouillon.source)?.logo} /> : null}
            onClick={() => ouvrir(l.etape)}
          />
        ))}
      </Carte>
      <Boite sx={{ display: 'flex', gap: space[8] }}>
        <Bouton variante="chip" onClick={() => setFeuille('archiver')} niveau="page" sx={{ flex: 1, minWidth: 0 }}>
          Archiver le plan
        </Bouton>
        <Bouton variante="chip" onClick={() => setFeuille('supprimer')} niveau="page" sx={{ flex: 1, minWidth: 0 }}>
          Supprimer le plan
        </Bouton>
      </Boite>
    </Page>
  )

  // ── Écran ouvert ─────────────────────────────────────────────────────────────
  let dessus = null
  if (etape) {
    const Etape = COMPOSANTS[etape]
    dessus = (
      <Page
        key={etape}
        bas={(
          <BarreBas phrase={raisonEtape} phraseId={raisonId}>
            <Bouton variante="chip" onClick={fermerEtape} sx={{ flex: 1, minWidth: 0 }}>Annuler</Bouton>
            <Bouton
              variante="ink"
              onClick={validerEtape}
              disabled={Boolean(raisonEtape)}
              raisonDansBarre
              aria-describedby={raisonEtape ? raisonId : undefined}
              sx={{ flex: 2, minWidth: 0 }}
            >
              Enregistrer
            </Bouton>
          </BarreBas>
        )}
      >
        <Etape
          draft={edition}
          patch={(u) => setEdition((e) => ({ ...e, ...u }))}
          min={dateMin}
          connectees={connectees}
          apresConnexion={false}
          connexion={connexion}
          onConnecter={connecter}
        />
      </Page>
    )
  }

  const lignesSource = [
    ...connectees.filter(getSource).map((id) => ({
      libelle: nomSource(id),
      icone: <LogoSource logo={getSource(id).logo} />,
      onClick: () => setBrouillon((b) => ({ ...b, source: id })),
    })),
    { libelle: 'Aucune', onClick: () => setBrouillon((b) => ({ ...b, source: null })) },
  ]

  return (
    <Boite sx={{ position: 'relative', height: '100%' }}>
      <Boite sx={dessus ? cachee : couche} inert={dessus ? true : undefined} aria-hidden={dessus ? true : undefined}>
        {liste}
      </Boite>
      {dessus && <Boite sx={couche}>{dessus}</Boite>}

      <FeuilleFlottante
        ouverte={feuille === 'source'}
        onFermer={() => setFeuille(null)}
        titre="Source de ce plan"
        lignes={lignesSource}
      />
      <FeuilleFlottante
        ouverte={feuille === 'archiver'}
        onFermer={() => setFeuille(null)}
        titre={`${plan.race_name} passera en lecture seule et rejoindra ton Historique des plans. Tu pourras créer un nouveau plan.`}
        lignes={[{ libelle: 'Archiver le plan', onClick: archiver }]}
        fermerLibelle="Annuler"
      />
      <FeuilleFlottante
        ouverte={feuille === 'supprimer'}
        onFermer={() => setFeuille(null)}
        titre={`${phraseSuppression(plan.race_name, plan.sessions?.length ?? 0)}${phraseMontre(montreTotal)}`}
        lignes={[{ libelle: 'Supprimer le plan', onClick: supprimer }]}
        fermerLibelle="Annuler"
      />

      <GardeChangements
        actif={change && !parti}
        titre="Tes changements ne sont pas enregistrés."
        action="Quitter sans enregistrer"
      />
    </Boite>
  )
}

export default ModifierPlanPage
