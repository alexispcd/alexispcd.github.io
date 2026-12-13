// Modifier le plan (lot T4) : lecture des changements demandés, plage de semaines
// régénérées et consigne pour le modèle. Module pur, sans import Deno ni npm : le
// front l'importe aussi (phrase « Les semaines 4 à 11 seront régénérées »), comme
// weeks.ts, pour annoncer exactement ce que la fonction fera.

import { getSource } from "../sources/catalog.ts"
import { addDaysISO, computeWeekBounds, dayTs, mondayOf } from "./weeks.ts"

/** Champs du plan qu'on peut changer depuis Modifier le plan. */
export interface Modifications {
  race_name?: string
  race_date?: string
  race_distance_m?: number
  race_elevation_m?: number | null
  goal_time_sec?: number | null
  fitness_snapshot?: Record<string, unknown>
  source?: string | null
  notes?: string | null
}

/** Valeurs actuelles du plan utiles aux contrôles et à la consigne. */
export interface PlanActuel {
  start_date: string | null
  race_name: string
  race_date: string
  race_distance_m: number
  race_elevation_m: number | null
  goal_time_sec: number | null
  fitness_snapshot: Record<string, unknown> | null
  notes: string | null
}

/** Champs dont le changement touche les allures, donc relance la régénération. */
export const CHAMPS_ALLURES = [
  "race_date", "race_distance_m", "race_elevation_m", "goal_time_sec", "fitness_snapshot", "notes",
] as const

export const NOM_MAX = 60
export const NOTES_MAX = 2000

/** Un changement touche-t-il les allures ? */
export const toucheAllures = (m: Modifications): boolean =>
  CHAMPS_ALLURES.some((c) => Object.prototype.hasOwnProperty.call(m, c))

/** Plus tôt possible pour la course : le lundi qui suit aujourd'hui (la semaine en cours n'est jamais touchée). */
export const dateCourseMin = (today: string): string => addDaysISO(mondayOf(today), 7)

/**
 * Plage régénérée pour un plan qui commence à `start` et dont la course est le `race` :
 * de la semaine qui suit celle d'aujourd'hui à la dernière (choix d'Alexis du
 * 13 décembre 2026 : la semaine en cours reste telle quelle). Plan pas encore
 * commencé : dès la semaine 1. `from > last` : aucune semaine à régénérer.
 */
export const plageRegeneration = (start: string, race: string, today: string): { from: number; last: number } => {
  const bounds = computeWeekBounds(start, race)
  const last = bounds.length
  const t = dayTs(today)
  if (t < dayTs(bounds[0].start)) return { from: 1, last }
  const courante = bounds.find((b) => dayTs(b.start) <= t && t <= dayTs(b.end))
  return { from: (courante ? courante.week_number : last) + 1, last }
}

const entierPositif = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v) && v > 0
const estDate = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(dayTs(v))

/**
 * Lit et contrôle les changements envoyés par le front. Seuls les champs connus sont
 * gardés ; un champ égal à la valeur actuelle est retiré. → { modifications } ou
 * { erreur } (texte en français pour l'utilisateur).
 */
export function lireModifications(
  brut: unknown,
  plan: PlanActuel,
  today: string,
): { modifications: Modifications } | { erreur: string } {
  if (!brut || typeof brut !== "object" || Array.isArray(brut)) return { erreur: "Modifications illisibles." }
  const b = brut as Record<string, unknown>
  const m: Modifications = {}

  if ("race_name" in b) {
    const nom = typeof b.race_name === "string" ? b.race_name.trim() : ""
    if (!nom || nom.length > NOM_MAX) return { erreur: "Indique le nom de ta course." }
    if (nom !== plan.race_name) m.race_name = nom
  }
  if ("race_date" in b) {
    if (!estDate(b.race_date) || dayTs(b.race_date) < dayTs(dateCourseMin(today))) {
      return { erreur: "Choisis une date de course à partir de lundi prochain." }
    }
    if (plan.start_date && dayTs(b.race_date) < dayTs(plan.start_date)) return { erreur: "La course doit suivre le début du plan." }
    if (b.race_date !== plan.race_date) m.race_date = b.race_date
  }
  if ("race_distance_m" in b) {
    if (!entierPositif(b.race_distance_m)) return { erreur: "Indique la distance de ta course." }
    if (b.race_distance_m !== plan.race_distance_m) m.race_distance_m = b.race_distance_m
  }
  if ("race_elevation_m" in b) {
    const d = b.race_elevation_m
    if (d !== null && !(typeof d === "number" && Number.isInteger(d) && d >= 0)) return { erreur: "Indique un dénivelé en mètres." }
    const valeur = d === 0 ? null : d
    if (valeur !== (plan.race_elevation_m ?? null)) m.race_elevation_m = valeur
  }
  if ("goal_time_sec" in b) {
    if (!entierPositif(b.goal_time_sec)) return { erreur: "Choisis un objectif." }
    if (b.goal_time_sec !== plan.goal_time_sec) m.goal_time_sec = b.goal_time_sec
  }
  if ("fitness_snapshot" in b) {
    const f = b.fitness_snapshot as Record<string, unknown> | null
    if (!f || typeof f !== "object" || Array.isArray(f)) return { erreur: "Indique ta forme." }
    if (f.source !== "manual" && !getSource(f.source as string)) return { erreur: "Indique ta forme." }
    const vma = f.vma_kmh
    if (typeof vma !== "number" || vma < 10 || vma > 25) return { erreur: "Indique ta VMA, entre 10 et 25 km/h." }
    if (JSON.stringify(f) !== JSON.stringify(plan.fitness_snapshot ?? null)) m.fitness_snapshot = f
  }
  if ("source" in b) {
    if (b.source !== null && !getSource(b.source as string)) return { erreur: "Source inconnue." }
    m.source = b.source as string | null
  }
  if ("notes" in b) {
    const n = b.notes === null ? "" : typeof b.notes === "string" ? b.notes.trim() : null
    if (n === null || n.length > NOTES_MAX) return { erreur: "Tes remarques n'ont pas pu être lues." }
    const valeur = n || null
    if (valeur !== (plan.notes ?? null)) m.notes = valeur
  }
  return { modifications: m }
}

const mmss = (sec: number): string => {
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  const s = sec % 60
  const p = (n: number) => String(n).padStart(2, "0")
  return h > 0 ? `${h}:${p(m)}:${p(s)}` : `${m}:${p(s)}`
}

/**
 * Consigne de la régénération : ce que l'athlète a changé, en clair, à la place de
 * l'ancienne consigne « séances manquées » (la régénération ne vient plus que de
 * Modifier le plan). Les nouvelles valeurs sont déjà dans le reste du prompt.
 */
export function consigneModifications(m: Modifications, plan: PlanActuel): string {
  const parts: string[] = []
  if (m.race_date) parts.push(`course déplacée du ${plan.race_date} au ${m.race_date}`)
  if (m.race_distance_m) parts.push(`distance passée de ${(plan.race_distance_m / 1000).toFixed(1)} à ${(m.race_distance_m / 1000).toFixed(1)} km`)
  if ("race_elevation_m" in m) parts.push(`dénivelé positif ${m.race_elevation_m ? `de ${m.race_elevation_m} m` : "retiré"}`)
  if (m.goal_time_sec) {
    parts.push(plan.goal_time_sec
      ? `objectif passé de ${mmss(plan.goal_time_sec)} à ${mmss(m.goal_time_sec)}`
      : `objectif fixé à ${mmss(m.goal_time_sec)}`)
  }
  if (m.fitness_snapshot) parts.push("forme mise à jour")
  if ("notes" in m) parts.push("remarques changées")
  if (!parts.length) return "L'athlète a modifié son plan : les données ci-dessus sont à jour. Poursuis une progression cohérente avec l'historique."
  return `L'athlète a modifié son plan (${parts.join(", ")}). Adapte la progression à ces données à jour, en partant de l'historique réel.`
}
