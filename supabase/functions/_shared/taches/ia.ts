// Prompts et lecture des réponses de l'IA pour les tâches. TypeScript pur.
// L'appel lui-même passe par _shared/anthropic.ts, dans l'Edge Function.

import { extractJson } from "../extract-json.ts"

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
