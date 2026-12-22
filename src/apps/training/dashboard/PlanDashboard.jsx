import { useState, useEffect, useEffectEvent, useCallback, useRef, useMemo } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { useAppNavigate } from '../../../hooks/useAppNavigate'
import { PLAN_DISPARU, useQuitterIntrouvable } from '../../../hooks/useQuitterIntrouvable'
import { estIntrouvable } from '../../../lib/reseau'
import { HAUT_BARRE } from '../../../components/AppHeader'
import { useAppCtx } from '../../../lib/context'
import FeuilleFlottante from '../../../ui/FeuilleFlottante'
import BarreAttente from '../../../ui/BarreAttente'
import { useAction } from '../../../ui/useAction'
import { useRouvrir } from '../../../ui/useRouvrir'
import { useFinAttente } from '../../../ui/useFinAttente'
import { DUREES } from '../../../lib/durees'
import Page from '../../../ui/Page'
import { space } from '../../../styles/tokens'
import PageEchecChargement from '../../../components/PageEchecChargement'
import BandeauChiffres from '../../../ui/BandeauChiffres'
import HistoSemaines from '../../../ui/HistoSemaines'
import GrilleSemaine from '../../../ui/GrilleSemaine'
import TableauSeances from '../../../ui/TableauSeances'
import {
  getPlan, subscribeToPlan,
  skipSession, adaptSessions,
  deletePlan, retryPlanGeneration, reprendreRegeneration, enregistrerTemps,
} from '../../../lib/training'
import {
  formatGoalTime, daysUntil, currentWeekNumber, cleanText, todayISO,
} from '../constants'
import {
  seancesDeSemaine, kmFaits, kmSemaine, uneDecimale, formaterKm, compteARebours, histogramme,
  joursGrille, blocGrille, ligneTableau, bandeauPasse,
} from './vueSemaine'
import { useEnvoiMontre } from '../session/useEnvoiMontre'
import SkipSheet from '../session/SkipSheet'
import CarteGeneration from './CarteGeneration'
import CarteEchecGeneration from './CarteEchecGeneration'
import CarteEchecRegeneration from './CarteEchecRegeneration'
import FeuilleTemps from './FeuilleTemps'
import { courseCourue } from './tempsCourse'
import { phraseSuppression } from '../modifier/modifier'
import { cles, reprendre } from '../../../lib/passage'
import { revenir } from '../../../lib/retour'
import { useAuRetour } from '../../../ui/useAuRetour'
import { usePositionDefilement } from '../../../ui/usePositionDefilement'
import Boite from '../../../ui/Boite'

const SAUT_ECHEC = 'La séance n\'a pas pu être sautée. Réessaie.'
const ADAPTATION_ECHEC = 'L\'adaptation n\'a pas abouti. Réessaie.'

// Carte d'attente en tête de page : son écart du bas s'ouvre et se replie avec elle,
// rien n'est ajouté entre les cartes du dashboard quand elle est repliée.
const CARTE_ATTENTE_SX = { '& .repli-interieur': { pb: space[12] } }

const nombreAdaptees = (n) =>
  (n > 0 ? `${n} séance${n > 1 ? 's' : ''} adaptée${n > 1 ? 's' : ''}` : 'Aucune séance à adapter')

/**
 * Dashboard d'un plan Training.
 * - Sur /training/plan/:planId : lit le plan de l'URL.
 * - Sur /training (TrainingEntree, lot T1b) : `planInitial`, déjà lu, s'affiche sans
 *   seconde lecture ni seconde barre ; `onPlanQuitte` relance l'entrée quand le plan
 *   en échec est supprimé (naviguer vers /training ne ferait rien, l'URL y est déjà).
 * Archiver et supprimer le plan en cours passent par la page Modifier le plan (lot T4).
 */
const PlanDashboard = ({ planInitial, onPlanQuitte }) => {
  const params = useParams()
  const planId = planInitial?.id ?? params.planId
  const navigate = useAppNavigate()
  const quitterIntrouvable = useQuitterIntrouvable()
  const navigateSansTransition = useNavigate()
  const location = useLocation()
  const { setHeaderActions } = useAppCtx()

  // Plan déposé par la page d'avant (Sauter et adapter, Modifier le plan) : affiché
  // sans lecture ni barre, comme planInitial.
  const [depot] = useState(() => (planInitial ? null : reprendre(cles.plan(params.planId))))
  const initial = planInitial ?? depot
  const [plan, setPlan] = useState(initial ?? null)
  const [loading, setLoading] = useState(!initial)
  const [loadError, setLoadError] = useState(null)
  // Relance du chargement (« Réessayer » de la carte d'échec).
  const [essai, setEssai] = useState(0)

  // Semaine sélectionnée : null tant que l'utilisateur n'a pas choisi → on retombe
  // sur la semaine courante (état dérivé plutôt que miroir dans un effet).
  // Persistée en sessionStorage pour survivre à un aller-retour vers une séance.
  const weekStorageKey = `training:selectedWeek:${planId}`
  const [selectedWeek, setSelectedWeek] = useState(() => {
    const v = sessionStorage.getItem(`training:selectedWeek:${planId}`)
    return v ? Number(v) : null
  })

  // Feuille « Sauter » : la séance visée reste posée pendant la fermeture de la feuille.
  const [sautCible, setSautCible] = useState(null)
  const [sautOuvert, setSautOuvert] = useState(false)
  const [tempsOuvert, setTempsOuvert] = useState(false)
  const [tempsRepris, setTempsRepris] = useState(null) // { secondes, alerte } après un envoi échoué
  const [suppressionOuverte, setSuppressionOuverte] = useState(false)
  const rouvrir = useRouvrir(tempsOuvert || suppressionOuverte)
  const [genTimedOut, setGenTimedOut] = useState(false)
  // Relance d'une génération ou d'une régénération : repart le délai de 6 min.
  const [relanceGen, setRelanceGen] = useState(0)
  const [adaptTitre, setAdaptTitre] = useState('')

  const attente = useFinAttente(loading)

  const saut = useAction({ attente: 'Saut de la séance', duree: DUREES.actionCourte, echec: SAUT_ECHEC })
  const adaptation = useAction({
    attente: 'Adaptation de tes séances',
    duree: DUREES.adaptation,
    succes: nombreAdaptees,
    echec: (e) => (e?.etape === 'saut' ? SAUT_ECHEC : ADAPTATION_ECHEC),
  })
  const enregistrementTemps = useAction({
    attente: 'Enregistrement de ton temps', duree: DUREES.enregistrement,
    echec: 'Ton temps n\'a pas pu être enregistré. Réessaie.',
  })
  const suppression = useAction({
    attente: 'Suppression du plan', duree: DUREES.actionCourte,
    echec: 'Le plan n\'a pas pu être supprimé. Réessaie.',
  })
  const reprise = useAction({
    attente: 'Relance de la régénération', duree: DUREES.actionCourte,
    echec: 'La régénération n\'a pas pu redémarrer. Réessaie.',
  })
  const relance = useAction({
    attente: 'Relance de la génération', duree: DUREES.actionCourte,
    echec: 'La génération n\'a pas pu redémarrer. Réessaie.',
  })
  const suppressionEchec = useAction({
    attente: 'Suppression du plan', duree: DUREES.actionCourte,
    echec: 'Le plan n\'a pas pu être supprimé. Réessaie.',
  })

  const selectWeek = (weekNumber) => {
    sessionStorage.setItem(weekStorageKey, String(weekNumber))
    setSelectedWeek(weekNumber)
  }

  // Régénération (lot T4) : `regen_from_week` posé. Échouée (ou délai dépassé), le
  // dashboard reste visible avec les semaines gardées et la carte d'échec en tête.
  const enGeneration = plan?.generation_status === 'generating'
  const regenEchouee = plan?.regen_from_week != null
    && (plan.generation_status === 'error' || (enGeneration && genTimedOut))
  const dashboardVisible = plan?.generation_status === 'ready' || regenEchouee

  const readyWeeks = useMemo(
    () => (dashboardVisible ? (plan.weeks ?? []) : []),
    [plan, dashboardVisible],
  )

  // Garde-fou : semaine restaurée absente du plan chargé (autre plan, régén). La
  // sélection est remise à null au rendu ; l'effet plus bas nettoie sessionStorage.
  if (selectedWeek != null && readyWeeks.length && !readyWeeks.some((w) => w.week_number === selectedWeek)) {
    setSelectedWeek(null)
  }

  const effectiveWeek = selectedWeek ?? (readyWeeks.length ? currentWeekNumber(readyWeeks) : null)

  const reloadPlan = useCallback(async () => {
    const p = await getPlan(planId)
    setPlan(p)
    return p
  }, [planId])

  // ── Chargement initial ──────────────────────────────────────────────────────
  // Changement de plan : état de chargement remis au rendu, l'effet ne fait que charger.
  const [prevPlanId, setPrevPlanId] = useState(planId)
  if (planId !== prevPlanId) {
    setPrevPlanId(planId)
    setLoading(true)
    setLoadError(null)
  }

  // Plan supprimé (geste retour, lien périmé) : retour à Training, sans carte d'échec.
  const planDisparu = useEffectEvent(() => {
    if (onPlanQuitte) onPlanQuitte()
    else quitterIntrouvable('/training', PLAN_DISPARU)
  })

  useEffect(() => {
    // Plan reçu de l'entrée /training : rien à lire au premier passage ; « Réessayer »
    // (essai) et reloadPlan relisent avec getPlan.
    if (initial && initial.id === planId && essai === 0) return undefined
    let cancelled = false
    getPlan(planId)
      .then((p) => { if (!cancelled) { setPlan(p); setLoading(false) } })
      .catch((e) => {
        console.error('[PlanDashboard] chargement :', e)
        if (cancelled) return
        if (estIntrouvable(e)) { planDisparu(); return }
        setLoadError('Les données n\'ont pas pu être chargées.')
        setLoading(false)
      })
    return () => { cancelled = true }
  }, [planId, essai, initial])

  const reessayer = () => {
    setLoading(true)
    setLoadError(null)
    setEssai((n) => n + 1)
  }

  // ── Garde-fou (suite) : retire de sessionStorage une semaine absente du plan ──
  useEffect(() => {
    const stored = sessionStorage.getItem(weekStorageKey)
    if (stored == null || !readyWeeks.length) return
    if (!readyWeeks.some((w) => String(w.week_number) === stored)) sessionStorage.removeItem(weekStorageKey)
  }, [readyWeeks, weekStorageKey])

  // ── Suivi de génération tant que le plan génère ──────────────────────────────
  useEffect(() => {
    if (!plan || plan.generation_status !== 'generating') return
    const unsub = subscribeToPlan(planId, async () => {
      await reloadPlan()
    })
    return unsub
  }, [plan?.generation_status, planId, reloadPlan]) // eslint-disable-line react-hooks/exhaustive-deps

  // ── Filet anti-blocage : si ça génère depuis plus de 6 min, bascule en erreur ──
  const isGenerating = enGeneration
  // Fin de génération : le délai dépassé est oublié dès le rendu.
  const [prevGenerating, setPrevGenerating] = useState(isGenerating)
  if (isGenerating !== prevGenerating) {
    setPrevGenerating(isGenerating)
    if (!isGenerating) setGenTimedOut(false)
  }
  useEffect(() => {
    if (!isGenerating) return
    const t = setTimeout(() => setGenTimedOut(true), 6 * 60 * 1000)
    return () => clearTimeout(t)
  }, [isGenerating, relanceGen])

  // Après un envoi sur la montre : plan relu sans repasser par l'écran de chargement.
  const envoi = useEnvoiMontre({ onEnvoye: reloadPlan })

  // Retour au premier plan (lendemain matin) : le plan se relit sans barre, sauf pendant
  // une action (sa carte d'attente garde la main).
  const occupeRetour = [saut, adaptation, enregistrementTemps, suppression, reprise, relance, suppressionEchec, envoi.action, envoi.connexion]
    .some((a) => a?.enCours)
  useAuRetour(reloadPlan, { desactive: loading || !plan || occupeRetour })

  // Retour d'une séance (chevron ou geste) : le dashboard reprend sa position.
  const brancherPosition = usePositionDefilement('cairn-dashboard-scroll', dashboardVisible && !attente.visible)

  // ── Actions du header ─────────────────────────────────────────────────────────
  const readOnly = plan?.status !== 'active'
  useEffect(() => {
    if (!plan || !dashboardVisible) { setHeaderActions([]); return }
    const ici = `${location.pathname}${location.search}`
    const actions = []
    if (!readOnly && plan.generation_status === 'ready') {
      actions.push({
        label: 'Modifier le plan',
        onClick: () => navigate(`/training/plan/${planId}/modifier`, { direction: 'forward', state: { retour: ici } }),
      })
    }
    if (readOnly) {
      if (courseCourue(plan, todayISO())) actions.push({ label: 'Saisir mon temps', onClick: () => { setTempsRepris(null); setTempsOuvert(true) } })
      actions.push({ label: 'Supprimer le plan', onClick: () => setSuppressionOuverte(true) })
    }
    actions.push({ label: 'Historique des séances', onClick: () => navigate('/historique', { direction: 'forward', state: { retour: ici } }) })
    actions.push({ label: 'Historique des plans', onClick: () => navigate('/training/historique', { direction: 'forward' }) })
    // Plan passé : titre au nom du plan. Plan en cours : le nom du plan en sous-ligne
    // du grand titre « Training ».
    setHeaderActions(actions, plan.race_name, readOnly ? { titreBarre: plan.race_name } : { sousTitre: plan.race_name })
    return () => setHeaderActions([])
  }, [plan, readOnly, dashboardVisible, navigate, setHeaderActions, planId, location.pathname, location.search])

  // ── Handlers séance ───────────────────────────────────────────────────────────
  // Rien n'est écrit avant le choix dans la feuille « Sauter ».
  const handleSkip = (session) => {
    setSautCible(session)
    setSautOuvert(true)
  }

  const marquerSautee = (id) => setPlan((p) => (p
    ? { ...p, sessions: p.sessions.map((s) => (s.id === id ? { ...s, status: 'skipped' } : s)) }
    : p))

  // Adaptation après un saut ; sauterAvant : le saut n'est pas encore écrit (dashboard).
  // La séance reste sautée si l'adaptation échoue.
  const adapter = ({ sessionId, titre }, sauterAvant = false) => {
    setAdaptTitre(titre)
    return adaptation.lancer(async () => {
      if (sauterAvant) {
        try {
          await skipSession(sessionId)
        } catch (e) {
          if (e && typeof e === 'object') e.etape = 'saut'
          throw e
        }
        marquerSautee(sessionId)
      }
      const { sessions: adapted } = await adaptSessions(sessionId)
      try {
        await reloadPlan()
      } catch (e) {
        console.error('[PlanDashboard] rechargement après adaptation :', e)
      }
      return adapted?.length ?? 0
    })
  }

  const sauterSansAdapter = async (session) => {
    const { ok } = await saut.lancer(() => skipSession(session.id))
    if (ok) marquerSautee(session.id)
  }

  // Arrivée depuis la page séance après « Sauter et adapter » : l'adaptation part une
  // seule fois (garde contre le double effet de StrictMode), puis le state est retiré
  // pour qu'un retour ne la relance pas. Lancée en chaîne de promesses (lint).
  const adaptationLancee = useRef(false)
  // Demande déposée par la page séance quand elle remonte au dashboard (navigate(-1)
  // ne porte pas de state), sinon reçue dans location.state.
  const [adaptationDeposee] = useState(() => reprendre(cles.adaptation(planId)))
  const demandeAdaptation = location.state?.adapter ?? adaptationDeposee
  const lancerAdaptationDemandee = useEffectEvent((demande) => {
    if (location.state?.adapter) navigateSansTransition(location.pathname, { replace: true, state: null })
    Promise.resolve().then(() => adapter(demande))
  })
  useEffect(() => {
    if (!demandeAdaptation || adaptationLancee.current) return
    adaptationLancee.current = true
    lancerAdaptationDemandee(demandeAdaptation)
  }, [demandeAdaptation])

  const seanceDe = (id) => plan?.sessions?.find((s) => s.id === id)

  // Séance ouverte d'ici : son chevron revient ici avec la reprise de la position, et
  // « Sauter et adapter » sait qu'il peut remonter (depuisDashboard).
  const handleOpen = (id) =>
    navigate(`/training/plan/${planId}/session/${id}`, {
      direction: 'forward',
      state: {
        retour: `${location.pathname}${location.search}`,
        retourEtat: { ...location.state, reprise: true },
        depuisDashboard: true,
      },
    })

  // Glisser « Envoyer » : feuille Date d'envoi sur la montre (séance pas encore envoyée).
  const handlePush = (id) => { const s = seanceDe(id); if (s) envoi.ouvrir(s) }

  const handleSkipId = (id) => { const s = seanceDe(id); if (s) handleSkip(s) }

  // ── Handlers plan ─────────────────────────────────────────────────────────────
  // Saisir mon temps (plan passé) : écrit race_time_sec, puis bandeau relu.
  const doTemps = async (secondes) => {
    const { ok, message } = await enregistrementTemps.lancer(async () => {
      await enregistrerTemps(planId, secondes)
      return reloadPlan()
    })
    if (!ok) {
      rouvrir(() => {
        setTempsRepris({ secondes, alerte: message })
        setTempsOuvert(true)
      })
    }
    return ok
  }

  // Supprimer un plan passé : retour à l'Historique des plans (state.retour), sinon /training.
  const doSupprimerPasse = async () => {
    const { ok } = await suppression.lancer(() => deletePlan(planId))
    if (!ok) return
    if (location.state?.retour) revenir(navigate, location, location.state.retour)
    else navigate('/training', { direction: 'back', replace: true })
  }

  // Réessayer une régénération (lot T4) : regenerate-plan reprend au premier bloc
  // manquant, sans toucher aux semaines gardées ; la page repasse sur la carte d'avancement.
  const doReprendre = async () => {
    const { ok } = await reprise.lancer(async () => {
      await reprendreRegeneration(planId)
      return reloadPlan()
    })
    if (ok) { setGenTimedOut(false); setRelanceGen((n) => n + 1) }
  }

  // Réessayer (lot T3) : même plan, mêmes réponses, semaines effacées et génération
  // relancée de zéro par generate-plan ; la page repasse sur la carte d'avancement.
  const doRetry = async () => {
    const { ok } = await relance.lancer(async () => {
      await retryPlanGeneration(planId)
      return reloadPlan()
    })
    if (ok) { setGenTimedOut(false); setRelanceGen((n) => n + 1) }
  }

  const doDeleteErrored = async () => {
    const { ok } = await suppressionEchec.lancer(() => deletePlan(planId))
    if (!ok) return
    if (onPlanQuitte) onPlanQuitte()
    else navigate('/training', { replace: true, direction: 'back' })
  }

  // ── États de rendu ────────────────────────────────────────────────────────────
  if (attente.visible) {
    return (
      <Boite sx={{ height: '100%', pt: HAUT_BARRE }}>
        <BarreAttente place="page" duree={DUREES.chargementPage} {...attente} />
      </Boite>
    )
  }

  if (loadError) {
    return <PageEchecChargement titre="Impossible de charger ton plan" onReessayer={reessayer} />
  }

  if (enGeneration && !genTimedOut) return <CarteGeneration plan={plan} />

  if (!regenEchouee && (plan.generation_status === 'error' || enGeneration)) {
    const timedOut = enGeneration && genTimedOut
    return (
      <CarteEchecGeneration
        message={timedOut
          ? 'La génération dépasse le délai attendu. Tes réponses sont gardées.'
          : (plan.generation_error || 'La génération n\'a pas abouti. Tes réponses sont gardées.')}
        onSupprimer={doDeleteErrored}
        onReessayer={doRetry}
        action={relance.barre.visible ? relance : suppressionEchec}
      />
    )
  }

  // ── Dashboard ─────────────────────────────────────────────────────────────────
  const weeks = plan.weeks
  const aujourdhui = todayISO()
  const effWeekObj = weeks.find((w) => w.week_number === effectiveWeek)
  const seances = effWeekObj ? seancesDeSemaine(plan.sessions, effWeekObj.id) : []
  const histo = histogramme(weeks)

  const bandeau = readOnly
    ? <BandeauChiffres cellules={bandeauPasse(plan, plan.sessions)} petite />
    : (
      <BandeauChiffres
        etiquetteSouple
        cellules={[
          { etiquette: plan.race_name, valeur: compteARebours(daysUntil(plan.race_date)) },
          { etiquette: 'Objectif', valeur: formatGoalTime(plan.goal_time_sec) ?? '-' },
          {
            etiquette: 'Semaine',
            nombre: kmFaits(seances),
            formater: formaterKm,
            sous: `/ ${uneDecimale(kmSemaine(effWeekObj))} km`,
          },
        ]}
      />
    )

  return (
    <>
      <Page gap={0} onActualiser={reloadPlan} refZone={brancherPosition}>
        {/* Cartes d'attente : repliées, elles n'ajoutent aucun écart. */}
        <BarreAttente place="carte" {...adaptation.barre} sx={CARTE_ATTENTE_SX}
          detail={`${adaptTitre} est sautée. Les séances des 10 prochains jours sont recalculées.`} />
        <BarreAttente place="carte" {...saut.barre} sx={CARTE_ATTENTE_SX} />
        <BarreAttente place="carte" {...enregistrementTemps.barre} sx={CARTE_ATTENTE_SX} />
        <BarreAttente place="carte" {...suppression.barre} sx={CARTE_ATTENTE_SX} />
        {regenEchouee && (
          <CarteEchecRegeneration
            message={enGeneration
              ? 'La régénération dépasse le délai attendu. Tes semaines déjà prêtes sont gardées.'
              : (plan.generation_error || 'La régénération n\'a pas abouti.')}
            onReessayer={doReprendre}
            action={reprise}
            sx={{ mb: space[12] }}
          />
        )}
        <BarreAttente place="carte" {...envoi.action.barre} sx={CARTE_ATTENTE_SX} />
        <BarreAttente place="carte" {...envoi.connexion.barre} sx={CARTE_ATTENTE_SX} />

        <Boite sx={{ display: 'flex', flexDirection: 'column', gap: space[12] }}>
          {bandeau}

          <HistoSemaines
            semaines={histo.semaines}
            max={histo.max}
            blocs={histo.blocs}
            selection={effectiveWeek}
            onChoisir={selectWeek}
          />

          <GrilleSemaine
            jours={joursGrille(effWeekObj?.start_date, aujourdhui)}
            blocs={seances.map((s) => blocGrille(s, plan, aujourdhui))}
            onOuvrir={handleOpen}
            vide="Aucune séance pour cette semaine."
          />

          {seances.length > 0 && (
            <TableauSeances
              lignes={seances.map((s) => ligneTableau(s, readOnly))}
              glisser={!readOnly}
              onOuvrir={handleOpen}
              onSauter={handleSkipId}
              onEnvoyer={handlePush}
            />
          )}
        </Boite>
      </Page>

      <SkipSheet
        session={sautCible}
        ouverte={sautOuvert}
        onFermer={() => setSautOuvert(false)}
        onAdapter={() => adapter({ sessionId: sautCible.id, titre: cleanText(sautCible.title) }, true)}
        onSansAdapter={() => sauterSansAdapter(sautCible)}
      />

      {/* Feuilles d'envoi sur la montre (glisser) */}
      {envoi.feuilles}

      <FeuilleTemps
        ouverte={tempsOuvert}
        plan={readOnly ? plan : null}
        reprise={tempsRepris}
        onFermer={() => setTempsOuvert(false)}
        onEnregistrer={(secondes) => { setTempsOuvert(false); doTemps(secondes) }}
      />

      <FeuilleFlottante
        ouverte={suppressionOuverte}
        onFermer={() => setSuppressionOuverte(false)}
        titre={phraseSuppression(plan.race_name, plan.sessions?.length ?? 0)}
        lignes={[{ libelle: 'Supprimer le plan', onClick: doSupprimerPasse }]}
        fermerLibelle="Annuler"
      />
    </>
  )
}

export default PlanDashboard
