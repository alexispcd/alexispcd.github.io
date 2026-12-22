// Brouillon de l'assistant de création de plan (lot T3) : conditions par étape,
// paliers d'objectif, nombre de semaines, corps envoyé à generate-plan, et garde du
// brouillon le temps d'une connexion de source. Pur, sans React ; testé par draft.test.js.

import { computeWeekBounds } from '../../../../supabase/functions/_shared/training/weeks.ts'
import { getSource, nomSource } from '../../../../supabase/functions/_shared/sources/catalog.ts'
import { parsePaceInput } from '../constants.js'

// Date CALENDAIRE locale. toISOString() convertirait minuit local en UTC et
// reculerait d'un jour à l'est de Greenwich (Europe/Paris) : aujourd'hui serait
// envoyé comme hier et rejeté par generate-plan.
const toISO = (date) => {
  const x = new Date(date)
  const pad = (n) => String(n).padStart(2, '0')
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`
}

/** Date d'aujourd'hui (ISO, minuit local). */
export const todayISODate = () => toISO(new Date())

/** Prochain lundi (ISO). Si aujourd'hui est lundi, renvoie lundi prochain (+7). */
export const nextMondayISO = () => {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  const delta = ((8 - d.getDay()) % 7) || 7 // getDay: 0=dim..6=sam ; lundi=1
  d.setDate(d.getDate() + delta)
  return toISO(d)
}

/** Nombre de jours d'aujourd'hui à une date (ISO), comptés en jours calendaires. */
export const joursAvant = (iso, aujourdhui = todayISODate()) => {
  if (!iso) return null
  const ts = (x) => Date.UTC(+x.slice(0, 4), +x.slice(5, 7) - 1, +x.slice(8, 10))
  return Math.round((ts(iso) - ts(aujourdhui)) / 86_400_000)
}

// ── Étapes ──────────────────────────────────────────────────────────────────

export const ETAPES = ['nom', 'date', 'distance', 'debut', 'forme', 'objectif', 'courses', 'remarques', 'recap']
export const ETAPE = Object.fromEntries(ETAPES.map((e, i) => [e, i]))

// Distances proposées (mètres) et clé de la prédiction de la source.
export const DISTANCES = [
  { libelle: '5 km', valeur: 5000, prediction: 'five_k' },
  { libelle: '10 km', valeur: 10000, prediction: 'ten_k' },
  { libelle: 'Semi', valeur: 21097, prediction: 'half' },
  { libelle: 'Marathon', valeur: 42195, prediction: 'marathon' },
]

/** Brouillon vide de l'assistant. */
export const emptyDraft = {
  name: '',
  date: '',
  distancePreset: null, // 5000 | 10000 | 21097 | 42195 | 'autre'
  distanceAutreKm: '', // saisie libre en km si 'autre'
  elevationM: '',
  startChoice: 'today', // 'today' | 'monday' | 'custom'
  startCustom: '', // ISO si 'custom'
  // Forme. source : undefined tant que l'étape n'a pas choisi, null pour « Aucune ».
  source: undefined,
  formeImportee: false,
  vmaKmh: '',
  thresholdPace: '', // "m:ss"
  vo2max: '',
  predictions: null, // { five_k, ten_k, half, marathon } en "h:mm:ss" ou "m:ss"
  // Objectif : palier choisi, ou 'autre' avec goalSec.
  objectif: null, // 'realiste' | 'ambitieux' | 'tresAmbitieux' | 'autre'
  goalSec: null,
  previousRaces: [], // [{ name, distance_m, date, time_sec }]
  notes: '',
}

/** Lit "7,5" ou "7.5" en nombre, NaN si vide ou invalide. */
const lireNombre = (texte) => {
  const t = String(texte ?? '').trim().replace(',', '.')
  return t === '' ? NaN : Number(t)
}

/** Distance résolue en mètres depuis le brouillon (0 si indéfinie). */
export const resolveDistanceM = (d) => {
  if (d.distancePreset === 'autre') {
    const km = lireNombre(d.distanceAutreKm)
    return km > 0 ? Math.round(km * 1000) : 0
  }
  return d.distancePreset ?? 0
}

/** Date de début : 'today' aujourd'hui, 'monday' lundi prochain, 'custom' la date choisie. */
export const resolveStartDate = (d) => {
  if (d.startChoice === 'monday') return nextMondayISO()
  if (d.startChoice === 'custom') return d.startCustom || ''
  return todayISODate()
}

/** Nombre de semaines du plan, même découpage que le serveur (weeks.ts), 0 sans dates valides. */
export const nombreSemaines = (debut, course) => {
  if (!debut || !course || debut > course) return 0
  return computeWeekBounds(debut, course).length
}

/** "1 semaine", "11 semaines". */
export const libelleSemaines = (n) => `${n} semaine${n > 1 ? 's' : ''}`

/** "44:05" ou "1:38:56" en secondes, null si invalide. */
export const lireTemps = (texte) => {
  if (typeof texte !== 'string') return null
  const parts = texte.trim().split(':').map(Number)
  if (parts.length < 2 || parts.length > 3 || parts.some((n) => Number.isNaN(n))) return null
  return parts.reduce((acc, n) => acc * 60 + n, 0)
}

// ── Source et forme ─────────────────────────────────────────────────────────

/** La source sait-elle donner la forme (import du bilan) ? */
export const donneForme = (id) => Boolean(getSource(id)?.capacites.forme)

/** Source proposée au départ : la première source connectée qui donne la forme, sinon Aucune. */
export const sourceParDefaut = (connectees) => connectees.find(donneForme) ?? connectees[0] ?? null

// ── Objectif ────────────────────────────────────────────────────────────────

/** Prédiction de la source pour la distance choisie, en secondes, ou null. */
export const predictionSec = (d) => {
  if (!d.source || !d.predictions) return null
  const distance = DISTANCES.find((x) => x.valeur === d.distancePreset)
  if (!distance) return null
  return lireTemps(d.predictions[distance.prediction])
}

/** Paliers de l'objectif : Réaliste = prédiction, Ambitieux -2 %, Très ambitieux -4 %. */
export const paliers = (prediction) => (prediction == null ? [] : [
  { cle: 'realiste', libelle: 'Réaliste', sec: prediction },
  { cle: 'ambitieux', libelle: 'Ambitieux', sec: Math.round(prediction * 0.98) },
  { cle: 'tresAmbitieux', libelle: 'Très ambitieux', sec: Math.round(prediction * 0.96) },
])

/** Objectif retenu en secondes : le palier choisi, sinon le temps des roues. */
export const objectifSec = (d) => {
  const palier = paliers(predictionSec(d)).find((p) => p.cle === d.objectif)
  if (palier) return palier.sec
  // Sans prédiction, les roues sont affichées directement : leur temps compte.
  const sansPaliers = predictionSec(d) == null
  return (d.objectif === 'autre' || sansPaliers) && d.goalSec > 0 ? d.goalSec : null
}

// ── Conditions ──────────────────────────────────────────────────────────────

/**
 * Raison pour laquelle l'étape ne peut pas encore être validée, null si elle l'est.
 * - ctx.connectees : ids des sources connectées du compte (étape forme).
 */
export const stepRaison = (step, d, ctx = {}) => {
  const today = todayISODate()
  switch (ETAPES[step]) {
    case 'nom':
      return d.name.trim() ? null : 'Indique le nom de ta course.'
    case 'date':
      return d.date && d.date > today ? null : 'Choisis une date de course à venir.'
    case 'distance': {
      if (!(resolveDistanceM(d) > 0)) return 'Indique la distance de ta course.'
      const dPlus = lireNombre(d.elevationM)
      if (String(d.elevationM).trim() !== '' && !(dPlus >= 0)) return 'Indique un dénivelé en mètres, ou laisse vide.'
      return null
    }
    case 'debut': {
      const start = resolveStartDate(d)
      return start && start >= today && start <= d.date ? null : 'Choisis un début entre aujourd\'hui et la course.'
    }
    case 'forme': {
      const connectees = ctx.connectees ?? []
      if (d.source && !connectees.includes(d.source)) return `Connecte ${nomSource(d.source)} ou choisis une autre source.`
      if (d.source && donneForme(d.source) && !d.formeImportee) return 'Importe ton bilan pour continuer.'
      const vma = lireNombre(d.vmaKmh)
      if (!(vma >= 10 && vma <= 25)) return 'Indique ta VMA, entre 10 et 25 km/h.'
      if (d.thresholdPace.trim() && parsePaceInput(d.thresholdPace) == null) return 'Écris ton allure seuil en m:ss, ou laisse vide.'
      return null
    }
    case 'objectif':
      if (objectifSec(d)) return null
      return predictionSec(d) == null ? 'Règle ton temps visé sur les roues.' : 'Choisis un objectif.'
    case 'recap':
      for (let i = 0; i < ETAPE.recap; i += 1) {
        const raison = stepRaison(i, d, ctx)
        if (raison) return raison
      }
      return null
    default:
      return null
  }
}

/** Première étape dont la condition n'est pas remplie (récap : où renvoyer). */
export const premiereEtapeIncomplete = (d, ctx) => {
  for (let i = 0; i < ETAPE.recap; i += 1) if (stepRaison(i, d, ctx)) return i
  return null
}

/** Validité de l'étape (contrôle le bouton Continuer). */
export const stepValid = (step, d, ctx) => stepRaison(step, d, ctx) === null

// ── Corps de generate-plan ──────────────────────────────────────────────────

export const buildPayload = (d) => {
  const vo2max = lireNombre(d.vo2max)
  const dPlus = lireNombre(d.elevationM)
  return {
    start_date: resolveStartDate(d),
    source: d.source ?? null,
    race: {
      name: d.name.trim(),
      date: d.date,
      distance_m: resolveDistanceM(d),
      elevation_m: dPlus > 0 ? Math.round(dPlus) : undefined,
    },
    goal_time_sec: objectifSec(d) ?? undefined,
    fitness_snapshot: {
      // D'où viennent les valeurs : la source si son bilan a été importé, sinon la main.
      source: d.source && d.formeImportee ? d.source : 'manual',
      vma_kmh: lireNombre(d.vmaKmh),
      threshold_pace_sec: parsePaceInput(d.thresholdPace) ?? undefined,
      vo2max: vo2max > 0 ? vo2max : undefined,
      predictions: d.source && d.formeImportee && d.predictions ? d.predictions : undefined,
    },
    previous_races: d.previousRaces.length ? d.previousRaces : undefined,
    notes: d.notes.trim() || undefined,
  }
}

// ── Garde du brouillon pendant une connexion de source ──────────────────────

const CLE = 'cairn.assistantPlan'
// Au-delà, le brouillon gardé est oublié : la connexion n'a pas ramené dans l'assistant.
const VALIDITE_MS = 60 * 60 * 1000

/** Garde le brouillon et l'étape avant de partir chez la marque. */
export const garderPourConnexion = (draft, step, stockage = globalThis.localStorage, maintenant = Date.now()) => {
  try { stockage?.setItem(CLE, JSON.stringify({ draft, step, quand: maintenant })) } catch { /* stockage plein ou refusé */ }
}

/** Brouillon gardé (sans l'effacer, voir oublierBrouillonGarde), ou null s'il n'y en a pas ou s'il est trop vieux. */
export const lireBrouillonGarde = (stockage = globalThis.localStorage, maintenant = Date.now()) => {
  try {
    const brut = stockage?.getItem(CLE)
    if (!brut) return null
    const { draft, step, quand } = JSON.parse(brut)
    if (!draft || typeof step !== 'number' || !(maintenant - quand < VALIDITE_MS)) return null
    return { draft: { ...emptyDraft, ...draft }, step }
  } catch {
    return null
  }
}

/** Efface le brouillon gardé. */
export const oublierBrouillonGarde = (stockage = globalThis.localStorage) => {
  try { stockage?.removeItem(CLE) } catch { /* rien à effacer */ }
}

// ── Dernières courses ───────────────────────────────────────────────────────

/** Course passée en cours de saisie (écran « Ajouter une course »). */
export const courseVide = { name: '', distanceKm: '', date: '', timeSec: 0 }

/** Raison pour laquelle la course ne peut pas encore être ajoutée, null sinon. */
export const raisonCourse = (c) => {
  if (!c.name.trim()) return 'Indique le nom de la course.'
  if (!(lireNombre(c.distanceKm) > 0)) return 'Indique sa distance.'
  if (!c.date || c.date > todayISODate()) return 'Choisis sa date.'
  if (!(c.timeSec > 0)) return 'Indique ton temps.'
  return null
}

// Champ à remplir pour une raison (id posé par l'étape), quand il y en a un à l'écran.
const CHAMPS = {
  'Indique le nom de ta course.': 'etape-nom',
  'Indique la distance de ta course.': 'etape-distance',
  'Indique un dénivelé en mètres, ou laisse vide.': 'etape-denivele',
  'Indique ta VMA, entre 10 et 25 km/h.': 'etape-vma',
  'Écris ton allure seuil en m:ss, ou laisse vide.': 'etape-seuil',
  'Indique le nom de la course.': 'course-nom',
  'Indique sa distance.': 'course-distance',
}
export const champDeRaison = (raison) => CHAMPS[raison]

/** Course saisie → entrée de previous_races ({ name, distance_m, date, time_sec }). */
export const versCourse = (c) => ({
  name: c.name.trim(),
  distance_m: Math.round(lireNombre(c.distanceKm) * 1000),
  date: c.date,
  time_sec: c.timeSec,
})
