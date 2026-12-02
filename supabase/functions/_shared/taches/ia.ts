// Prompts et lecture des réponses de l'IA pour les tâches. TypeScript pur.
// L'appel lui-même passe par _shared/anthropic.ts, dans l'Edge Function.

import { extractJson } from "../extract-json.ts"
import { addDaysISO, dayOfWeek } from "../training/weeks.ts"
import { estHeure } from "./rappels.ts"
import { estDate } from "./recurrences.ts"

/** Estimation : rapide et peu chère. */
export const MODELE_ESTIMATION = "claude-haiku-4-5"
/** Sous-étapes et explication : plus soignées. */
export const MODELE_EXPLICATION = "claude-sonnet-4-6"

export const MAX_ETAPES = 8

export interface Etape {
  titre: string
  fait: boolean
}

export const SYSTEME_ESTIMATION = [
  "Tu estimes l'effort d'une tâche personnelle, notée de 1 à 3.",
  "1 : rapide et simple, moins de 15 minutes (un appel, un mail, un achat en ligne).",
  "2 : demande de la concentration ou jusqu'à une heure (un dossier simple, un rangement).",
  "3 : grosse tâche, plus d'une heure ou plusieurs étapes (une démarche administrative longue, un gros bricolage).",
  'Réponds uniquement en JSON : {"points": 1}.',
].join("\n")

export const messageEstimation = (titre: string, notes: string | null): string =>
  notes ? `Tâche : ${titre}\nPrécisions : ${notes}` : `Tâche : ${titre}`

/** Points lus dans la réponse, ou null si elle est illisible. */
export const lirePoints = (brut: string): 1 | 2 | 3 | null => {
  try {
    const points = JSON.parse(extractJson(brut))?.points
    return points === 1 || points === 2 || points === 3 ? points : null
  } catch {
    return null
  }
}

export const SYSTEME_EXPLICATION = [
  "Tu aides quelqu'un qui procrastine à faire une tâche personnelle, en France.",
  `Découpe la tâche en 2 à ${MAX_ETAPES} étapes concrètes, courtes, qui commencent par un verbe.`,
  "Puis explique comment la faire : où aller, quoi préparer, les pièges à éviter.",
  "Tutoie. Français simple. Aucun tiret long. Pas de markdown dans les textes.",
  "Si tu n'es pas sûr d'un détail (un site officiel, un délai), dis-le plutôt que d'inventer.",
  'Réponds uniquement en JSON : {"etapes": ["..."], "explication": "..."}.',
].join("\n")

export const messageExplication = messageEstimation

/** Étapes et explication lues dans la réponse, ou null si elle est illisible. */
export const lireExplication = (brut: string): { etapes: Etape[]; explication: string } | null => {
  try {
    const data = JSON.parse(extractJson(brut))
    const explication = typeof data?.explication === "string" ? nettoyer(data.explication) : ""
    const etapes = Array.isArray(data?.etapes)
      ? data.etapes
        .filter((e: unknown): e is string => typeof e === "string" && e.trim() !== "")
        .slice(0, MAX_ETAPES)
        .map((titre: string) => ({ titre: nettoyer(titre).slice(0, 200), fait: false }))
      : []
    if (etapes.length === 0 || explication === "") return null
    return { etapes, explication: explication.slice(0, 4000) }
  } catch {
    return null
  }
}

/** Retire les tirets longs que le modèle glisserait malgré la consigne. */
const nettoyer = (texte: string): string => texte.replace(/\s*[\u2013\u2014]\s*/g, ", ").trim()

// ── Analyse d'une phrase libre (vocal, champ d'un jour) ──────────────────────────

export type Priorite = "haute" | "normale" | "basse"

export interface Analyse {
  titre: string
  /** Jour fixe : la tâche est posée ce jour-là et ne bouge plus. */
  jour: string | null
  /** Date limite : le planning la place ce jour-là ou avant. */
  echeance: string | null
  /** Heure de la notification propre à la tâche, « HH:MM », heure de Paris. */
  heure: string | null
  priorite: Priorite
  points: 1 | 2 | 3 | null
  precisions: string | null
}

const JOURS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"]
const CALENDRIER_JOURS = 21

/** Les 3 semaines qui viennent, une ligne par jour : le modèle n'a pas à calculer de date. */
export const calendrier = (aujourdhui: string): string => {
  const lignes = []
  for (let i = 0; i < CALENDRIER_JOURS; i++) {
    const jour = addDaysISO(aujourdhui, i)
    const nom = JOURS[dayOfWeek(jour) - 1]
    const repere = i === 0 ? " (aujourd'hui)" : i === 1 ? " (demain)" : i === 2 ? " (après-demain)" : ""
    lignes.push(`${nom} ${jour}${repere}`)
  }
  return lignes.join("\n")
}

export const SYSTEME_ANALYSE = [
  "Tu lis une tâche personnelle dictée ou tapée en français et tu en extrais les champs.",
  "titre : la tâche seule, courte, avec une majuscule, sans la date, l'heure ni la priorité. Garde les mots de la personne.",
  "jour : si un jour précis est dit (« demain », « jeudi », « le 12 »), la date yyyy-MM-dd prise dans le calendrier fourni. Sinon null.",
  "echeance : si une date limite est dite (« avant jeudi », « d'ici vendredi », « au plus tard le 12 »), la date yyyy-MM-dd. Sinon null. Jamais jour et echeance ensemble : une limite va dans echeance.",
  "heure : si une heure est dite (« à 9h », « pour 14h30 »), au format HH:MM. Sinon null.",
  "priorite : haute si c'est urgent, important ou prioritaire ; basse si « quand j'ai le temps », « pas pressé » ; sinon normale.",
  "points : l'effort de 1 à 3. 1 : moins de 15 minutes. 2 : jusqu'à une heure. 3 : plus d'une heure ou plusieurs étapes.",
  "precisions : les détails utiles qui ne sont pas le titre, sinon null.",
  "Aucun tiret long.",
  'Réponds uniquement en JSON : {"titre": "...", "jour": null, "echeance": null, "heure": null, "priorite": "normale", "points": 2, "precisions": null}.',
].join("\n")

export const messageAnalyse = (texte: string, aujourdhui: string): string =>
  `Calendrier :\n${calendrier(aujourdhui)}\n\nTâche : ${texte}`

const datePossible = (v: unknown, aujourdhui: string): string | null =>
  estDate(v) && v >= aujourdhui ? v : null

const texteCourt = (v: unknown, max: number): string | null => {
  if (typeof v !== "string") return null
  const t = nettoyer(v).slice(0, max)
  return t === "" ? null : t
}

/** Champs lus dans la réponse, chacun vérifié ; null si la réponse est illisible ou sans titre. */
export const lireAnalyse = (brut: string, aujourdhui: string): Analyse | null => {
  try {
    const data = JSON.parse(extractJson(brut))
    const titre = texteCourt(data?.titre, 200)
    if (!titre) return null
    const jour = datePossible(data.jour, aujourdhui)
    const heure = estHeure(data.heure) ? data.heure.padStart(5, "0") : null
    const priorite: Priorite = data.priorite === "haute" || data.priorite === "basse" ? data.priorite : "normale"
    const points = data.points === 1 || data.points === 2 || data.points === 3 ? data.points : null
    return {
      titre,
      jour,
      echeance: jour ? null : datePossible(data.echeance, aujourdhui),
      heure,
      priorite,
      points,
      precisions: texteCourt(data.precisions, 2000),
    }
  } catch {
    return null
  }
}
