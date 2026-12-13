// Modifier le plan (lot T4) : brouillon tiré du plan (même forme que celui de
// l'assistant, pour rouvrir ses écrans tels quels), lignes de la page, changements
// envoyés à regenerate-plan et phrase de la barre. Pur, sans React ; testé par
// modifier.test.js.

import { formatShortDayAnnee } from '../../../lib/dates.js'
import { formatGoalTime, formatPace, parsePaceInput } from '../constants.js'
import { nomSource } from '../../../../supabase/functions/_shared/sources/catalog.ts'
import {
  plageRegeneration, toucheAllures,
} from '../../../../supabase/functions/_shared/training/modification.ts'
import { DISTANCES, buildPayload, objectifSec, resolveDistanceM } from '../wizard/draft.js'

/** Écrans de l'assistant rouverts par la page, et les champs du brouillon que chacun change. */
export const CHAMPS_ETAPE = {
  nom: ['name'],
  date: ['date'],
  distance: ['distancePreset', 'distanceAutreKm', 'elevationM'],
  forme: ['source', 'formeImportee', 'vmaKmh', 'thresholdPace', 'vo2max', 'predictions'],
  objectif: ['objectif', 'goalSec'],
  remarques: ['notes'],
}

/** Nombre en texte de saisie, virgule décimale (« 16,6 »), vide si absent. */
const texteNombre = (n) => (typeof n === 'number' && Number.isFinite(n) ? String(n).replace('.', ',') : '')

/**
 * Brouillon de l'assistant tiré du plan. L'objectif part en « Autre temps » avec le temps
 * actuel : une prédiction réimportée ne le change jamais sans qu'on le touche.
 */
export const brouillonDuPlan = (plan) => {
  const f = plan.fitness_snapshot ?? {}
  const preset = DISTANCES.find((d) => d.valeur === plan.race_distance_m)
  return {
    name: plan.race_name ?? '',
    date: plan.race_date ?? '',
    distancePreset: preset ? preset.valeur : 'autre',
    distanceAutreKm: preset ? '' : texteNombre(plan.race_distance_m / 1000),
    elevationM: plan.race_elevation_m ? String(plan.race_elevation_m) : '',
    startChoice: 'custom',
    startCustom: plan.start_date ?? '',
    source: plan.source ?? null,
    formeImportee: Boolean(f.source) && f.source !== 'manual',
    vmaKmh: texteNombre(f.vma_kmh),
    thresholdPace: f.threshold_pace_sec ? formatPace(f.threshold_pace_sec) : '',
    vo2max: f.vo2max != null ? String(f.vo2max) : '',
    predictions: f.predictions ?? null,
    objectif: plan.goal_time_sec ? 'autre' : null,
    goalSec: plan.goal_time_sec ?? null,
    previousRaces: [],
    notes: plan.notes ?? '',
  }
}

/** Le brouillon avec les champs de l'écran `etape` repris de sa copie de travail. */
export const fusionner = (brouillon, edition, etape) => {
  const suite = { ...brouillon }
  for (const champ of CHAMPS_ETAPE[etape] ?? []) suite[champ] = edition[champ]
  return suite
}

/** Forme envoyée (sans les champs absents). */
const forme = (d) => JSON.parse(JSON.stringify(buildPayload(d).fitness_snapshot))

/** Valeurs de forme comparées, sans la source : changer la source seule ne régénère pas. */
const valeursForme = (d) => JSON.stringify({
  vma: d.vmaKmh.trim(),
  seuil: d.thresholdPace.trim(),
  vo2max: d.vo2max.trim(),
  predictions: d.formeImportee ? d.predictions : null,
})

const denivele = (d) => {
  const n = Number(String(d.elevationM).replace(',', '.'))
  return n > 0 ? Math.round(n) : null
}

/**
 * Changements à envoyer, seulement les champs qui diffèrent du plan (mêmes noms que
 * training_plans, lus par lireModifications de modification.ts).
 */
export const modificationsDe = (initial, d) => {
  const m = {}
  if (d.name.trim() !== initial.name.trim()) m.race_name = d.name.trim()
  if (d.date !== initial.date) m.race_date = d.date
  if (resolveDistanceM(d) !== resolveDistanceM(initial)) m.race_distance_m = resolveDistanceM(d)
  if (denivele(d) !== denivele(initial)) m.race_elevation_m = denivele(d)
  if ((d.source ?? null) !== (initial.source ?? null)) m.source = d.source ?? null
  if (valeursForme(d) !== valeursForme(initial)) m.fitness_snapshot = forme(d)
  const objectif = objectifSec(d)
  if (objectif && objectif !== objectifSec(initial)) m.goal_time_sec = objectif
  if (d.notes.trim() !== initial.notes.trim()) m.notes = d.notes.trim() || null
  return m
}

// ── Lignes de la page ───────────────────────────────────────────────────────

const libelleDistance = (d) => {
  const m = resolveDistanceM(d)
  if (!m) return 'À compléter'
  return DISTANCES.find((x) => x.valeur === d.distancePreset)?.libelle ?? `${texteNombre(Math.round(m / 100) / 10)} km`
}

const libelleForme = (d) => {
  const parts = []
  if (d.vmaKmh) parts.push(`VMA ${d.vmaKmh}`)
  if (d.thresholdPace?.trim() && parsePaceInput(d.thresholdPace) != null) parts.push(`seuil ${d.thresholdPace.trim()}`)
  if (d.vo2max) parts.push(`VO2max ${d.vo2max}`)
  return parts.join(' · ') || 'À compléter'
}

/** Début d'un texte libre, coupé à 22 caractères. */
const extrait = (texte) => {
  const t = texte.trim().replace(/\s+/g, ' ')
  if (!t) return 'Aucune'
  return t.length > 22 ? `${t.slice(0, 21)}…` : t
}

const VALEURS = {
  nom: (d) => d.name.trim(),
  date: (d) => (d.date ? formatShortDayAnnee(d.date) : ''),
  distance: libelleDistance,
  denivele: (d) => (denivele(d) ? `${denivele(d)} m` : 'Aucun'),
  source: (d) => (d.source ? nomSource(d.source) : 'Aucune'),
  forme: libelleForme,
  objectif: (d) => formatGoalTime(objectifSec(d)) ?? 'À compléter',
  remarques: (d) => extrait(d.notes),
}

const LIGNES = [
  { cle: 'nom', libelle: 'Course', etape: 'nom' },
  { cle: 'date', libelle: 'Date', etape: 'date' },
  { cle: 'distance', libelle: 'Distance', etape: 'distance' },
  { cle: 'denivele', libelle: 'Dénivelé positif', etape: 'distance' },
  { cle: 'source', libelle: 'Source', etape: null },
  { cle: 'forme', libelle: 'Forme', etape: 'forme' },
  { cle: 'objectif', libelle: 'Objectif', etape: 'objectif' },
  { cle: 'remarques', libelle: 'Remarques', etape: 'remarques' },
]

/**
 * Lignes de la page : libellé, valeur, `avant` (ancienne valeur d'une ligne changée,
 * LigneSaisie la préfixe de « avant »)
 * et l'écran à rouvrir (`etape`, null pour la Source, qui ouvre sa feuille).
 */
export const lignesModifier = (initial, d) => LIGNES.map((l) => {
  const valeur = VALEURS[l.cle](d)
  const ancienne = VALEURS[l.cle](initial)
  return { ...l, valeur, avant: valeur !== ancienne ? ancienne : null }
})

// ── Phrase de la barre ──────────────────────────────────────────────────────

/** « La semaine 11 sera régénérée », « Les semaines 4 à 11 seront régénérées ». */
const semainesRegenerees = (from, last) => (from === last
  ? `La semaine ${from} sera régénérée avec ce changement.`
  : `Les semaines ${from} à ${last} seront régénérées avec ce changement.`)

/**
 * Plage que regenerate-plan régénérera pour ces changements, ou null s'ils ne touchent
 * pas les allures (nom, source). `from > last` : rien à régénérer.
 */
export const plageDe = (plan, mods, aujourdhui) => {
  if (!toucheAllures(mods)) return null
  return plageRegeneration(plan.start_date ?? aujourdhui, mods.race_date ?? plan.race_date, aujourdhui)
}

/** « 1 séance déjà envoyée reste sur ta montre. », précédée d'une espace ; vide à 0. */
export const phraseMontre = (n) => (n > 0
  ? ` ${n} séance${n > 1 ? 's' : ''} déjà envoyée${n > 1 ? 's restent' : ' reste'} sur ta montre.`
  : '')

/**
 * Phrase au-dessus de « Enregistrer », null sans régénération.
 * - surMontre : séances déjà envoyées dans les semaines régénérées.
 */
export const phraseRegeneration = (plage, surMontre = 0) => {
  if (!plage) return null
  if (plage.from > plage.last) return 'Le changement s\'applique sans régénérer de semaine.'
  return `${semainesRegenerees(plage.from, plage.last)}${phraseMontre(surMontre)}`
}

/** Confirmation de suppression : « Pr 10k et ses 33 séances seront supprimés, séances faites comprises. » */
export const phraseSuppression = (nom, n) => {
  if (n > 1) return `${nom} et ses ${n} séances seront supprimés, séances faites comprises.`
  if (n === 1) return `${nom} et sa séance seront supprimés.`
  return `${nom} sera supprimé.`
}
