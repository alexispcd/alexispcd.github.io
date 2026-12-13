import { useEffect, useId, useState } from 'react'
import { useAppNavigate } from '../../../hooks/useAppNavigate'
import { useConnexionSource } from '../../../hooks/useConnexionSource'
import { useAppCtx } from '../../../lib/context'
import { texteErreur } from '../../../lib/reseau'
import { DUREES } from '../../../lib/durees'
import { getStatutSources } from '../../../lib/sources'
import { generatePlan, getCurrentPlan } from '../../../lib/training'
import { deposerPlan } from '../../../lib/passage'
import Page from '../../../ui/Page'
import BarreAttente from '../../../ui/BarreAttente'
import BarreBas from '../../../ui/BarreBas'
import BarreProgression from '../../../ui/BarreProgression'
import Bouton from '../../../ui/Bouton'
import GardeChangements from '../../../ui/GardeChangements'
import { useFinAttente } from '../../../ui/useFinAttente'
import { useMessage } from '../../../ui/useMessage'
import {
  ETAPE, ETAPES, buildPayload, courseVide, emptyDraft, garderPourConnexion, lireBrouillonGarde,
  oublierBrouillonGarde, raisonCourse, sourceParDefaut, stepRaison, versCourse,
} from './draft'
import { EtapeDate, EtapeDebut, EtapeDistance, EtapeNom } from './etapes/EtapesCourse'
import EtapeForme from './etapes/EtapeForme'
import EtapeObjectif from './etapes/EtapeObjectif'
import EtapeCourses from './etapes/EtapeCourses'
import EtapeRemarques from './etapes/EtapeRemarques'
import EtapeRecap from './etapes/EtapeRecap'

const CHEMIN = '/training/wizard'

const COMPOSANTS = {
  nom: EtapeNom,
  date: EtapeDate,
  distance: EtapeDistance,
  debut: EtapeDebut,
  forme: EtapeForme,
  objectif: EtapeObjectif,
  courses: EtapeCourses,
  remarques: EtapeRemarques,
  recap: EtapeRecap,
}

/** Brouillon avec la source par défaut tant que l'étape forme n'en a pas choisi. */
const avecSource = (d, connectees) =>
  (d.source === undefined && connectees ? { ...d, source: sourceParDefaut(connectees) } : d)

/**
 * Assistant de création de plan (lot T3, structure W3) : 9 étapes, une question par
 * écran, pastille « 2 / 9 » dans la barre du haut, BarreProgression dessous, barre du
 * bas « Retour » et « Continuer » (« Générer mon plan » au récap). Une réponse manquante
 * désactive « Continuer » avec sa phrase. Le récap ramène à une étape, « Continuer »
 * y revient directement. Le brouillon n'est gardé (localStorage) que le temps d'une
 * connexion de source lancée depuis l'étape forme.
 */
const PlanWizard = () => {
  const navigate = useAppNavigate()
  const { setHeaderActions } = useAppCtx()
  const { afficher } = useMessage()
  const connexion = useConnexionSource()
  const raisonId = useId()

  // Retour d'une connexion : brouillon et étape repris une fois, puis oubliés.
  const [repris] = useState(lireBrouillonGarde)
  useEffect(() => { oublierBrouillonGarde() }, [])
  const apresConnexion = Boolean(repris)

  const [step, setStep] = useState(repris?.step ?? 0)
  const [brouillon, setBrouillon] = useState(repris?.draft ?? emptyDraft)
  const [depuisRecap, setDepuisRecap] = useState(false)
  const [course, setCourse] = useState(null) // course passée en cours d'ajout
  const [connectees, setConnectees] = useState(null) // ids des sources connectées
  const [generating, setGenerating] = useState(false)
  const attenteGeneration = useFinAttente(generating)

  // Sources connectées du compte, relues au retour au premier plan. Un échec laisse
  // la liste vide : l'assistant reste utilisable sans source.
  useEffect(() => {
    let annule = false
    const lire = () => getStatutSources()
      .then((s) => { if (!annule) setConnectees(s.filter((x) => x.etat === 'connectee').map((x) => x.id)) })
      .catch((e) => {
        console.error('[PlanWizard] sources :', e)
        if (!annule) setConnectees((c) => c ?? [])
      })
    lire()
    const surRetour = () => { if (document.visibilityState === 'visible') lire() }
    document.addEventListener('visibilitychange', surRetour)
    return () => { annule = true; document.removeEventListener('visibilitychange', surRetour) }
  }, [])

  useEffect(() => {
    setHeaderActions([], null, { pastille: `${step + 1} / ${ETAPES.length}` })
    return () => setHeaderActions([])
  }, [step, setHeaderActions])

  const draft = avecSource(brouillon, connectees)
  const patch = (u) => setBrouillon((d) => ({ ...avecSource(d, connectees), ...u }))
  const ctx = { connectees: connectees ?? [] }
  const etape = ETAPES[step]
  const enAjout = etape === 'courses' && course != null
  const raison = enAjout ? raisonCourse(course) : stepRaison(step, draft, ctx)
  const estRecap = step === ETAPE.recap
  const aDesReponses = step > 0 || JSON.stringify(brouillon) !== JSON.stringify(emptyDraft)

  const aller = (n) => {
    setStep(n)
    setCourse(null)
  }

  const handleGenerate = async () => {
    setGenerating(true)
    try {
      await generatePlan(buildPayload(draft))
      // Le plan en génération est relu sous la même attente et passé à l'entrée de
      // Training, qui l'affiche sur sa page sans seconde barre.
      await getCurrentPlan().then(deposerPlan, (e) => console.error('[PlanWizard] relecture du plan :', e))
      navigate('/training', { replace: true, direction: 'forward' })
    } catch (e) {
      setGenerating(false)
      afficher(e?.status === 409
        ? 'Un plan est déjà en cours. Archive-le avant d\'en créer un nouveau.'
        : texteErreur(e, 'La génération n\'a pas pu démarrer. Réessaie.'))
    }
  }

  const continuer = () => {
    if (raison) return
    if (enAjout) {
      patch({ previousRaces: [...draft.previousRaces, versCourse(course)] })
      setCourse(null)
      return
    }
    if (estRecap) { handleGenerate(); return }
    aller(depuisRecap ? ETAPE.recap : step + 1)
  }

  const retour = () => {
    if (enAjout) { setCourse(null); return }
    aller(Math.max(0, step - 1))
  }

  const goTo = (n) => {
    setDepuisRecap(true)
    aller(n)
  }

  // Connexion d'une source depuis l'étape forme : le brouillon part en localStorage,
  // le retour ramène ici (CHEMIN), à cette étape.
  const connecter = async (id) => {
    garderPourConnexion({ ...draft, source: id }, step)
    const { ok } = await connexion.lancer(id, CHEMIN)
    if (!ok) oublierBrouillonGarde()
  }

  const Etape = COMPOSANTS[etape]
  const libellePrincipal = enAjout ? 'Ajouter' : estRecap ? 'Générer mon plan' : 'Continuer'

  const barre = (
    <BarreBas phrase={attenteGeneration.visible ? null : raison} phraseId={raisonId}>
      {attenteGeneration.visible
        ? (
          <BarreAttente
            place="barre"
            phrase="Lancement de la génération"
            duree={DUREES.actionCourte}
            {...attenteGeneration}
            sx={{ flex: 1, minWidth: 0 }}
          />
        )
        : (
          <>
            {(step > 0 || enAjout) && (
              <Bouton variante="chip" onClick={retour} sx={{ flex: 1, minWidth: 0 }}>
                {enAjout ? 'Annuler' : 'Retour'}
              </Bouton>
            )}
            <Bouton
              variante="ink"
              onClick={continuer}
              disabled={Boolean(raison)}
              raisonDansBarre
              aria-describedby={raison ? raisonId : undefined}
              sx={{ flex: 2, minWidth: 0 }}
            >
              {libellePrincipal}
            </Bouton>
          </>
        )}
    </BarreBas>
  )

  return (
    <>
      {/* Remontée à chaque étape : la page repart du haut. */}
      <Page key={`${step}-${enAjout}`} bas={barre}>
        <BarreProgression
          valeur={step + 1}
          max={ETAPES.length}
          label={`Étape ${step + 1} sur ${ETAPES.length}`}
        />
        <Etape
          draft={draft}
          patch={patch}
          goTo={goTo}
          connectees={connectees}
          apresConnexion={apresConnexion}
          connexion={connexion}
          onConnecter={connecter}
          course={course}
          setCourse={setCourse}
          onAjouter={() => setCourse(courseVide)}
        />
      </Page>

      <GardeChangements
        actif={aDesReponses && !generating && !connexion.enCours}
        titre="Tes réponses ne seront pas gardées."
        action="Quitter l'assistant"
      />
    </>
  )
}

export default PlanWizard
