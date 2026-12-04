// Phrases renvoyées après une commande (lues par Siri, affichées par l'app). TypeScript pur.

import { addDaysISO, dayOfWeek } from "../training/weeks.ts"
import { libelleHeure, momentParis } from "./rappels.ts"
import type { RecurrenceDite } from "./ia.ts"

const JOUR_LONG = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })
const JOURS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"]

/** « aujourd'hui », « demain », « jeudi 10 décembre ». */
export const nomDuJour = (jour: string, aujourdhui: string): string => {
  if (jour === aujourdhui) return "aujourd'hui"
  if (jour === addDaysISO(aujourdhui, 1)) return "demain"
  return JOUR_LONG.format(new Date(`${jour}T00:00:00Z`))
}

const majuscule = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1)

/** « A », « A et B », « A, B et C ». */
export const enumeration = (elements: string[]): string =>
  elements.length <= 1 ? elements.join("") : `${elements.slice(0, -1).join(", ")} et ${elements[elements.length - 1]}`

const depuis = (jour: string, aujourdhui: string): string => {
  if (jour === aujourdhui) return "à partir d'aujourd'hui"
  if (jour === addDaysISO(aujourdhui, 1)) return "à partir de demain"
  return `à partir du ${nomDuJour(jour, aujourdhui)}`
}

/** « tous les lundis », « tous les 3 jours, à partir de demain », « tous les mois, à partir du … ». */
export const texteRecurrence = (r: RecurrenceDite, aujourdhui: string): string => {
  if (r.unite === "week" && r.nombre === 1) return `tous les ${JOURS[dayOfWeek(r.debut) - 1]}s`
  const base = r.unite === "day"
    ? (r.nombre === 1 ? "tous les jours" : `tous les ${r.nombre} jours`)
    : r.unite === "week"
    ? `toutes les ${r.nombre} semaines`
    : (r.nombre === 1 ? "tous les mois" : `tous les ${r.nombre} mois`)
  return `${base}, ${depuis(r.debut, aujourdhui)}`
}

export interface Ajout {
  titre: string
  /** Jour où la tâche est posée, après planification. */
  jour: string | null
  /** Instant ISO du rappel. */
  rappel: string | null
  recurrence: RecurrenceDite | null
}

/**
 * « Ajoutée pour jeudi 3 décembre, rappel à 9h. », « Ajoutée, tous les lundis. »,
 * « Ajoutée pour demain, rappel mercredi 2 décembre à 18h. », « 3 tâches ajoutées : A, B et C. »
 */
export const phraseAjouts = (ajouts: Ajout[], aujourdhui: string): string => {
  if (ajouts.length > 1) return `${ajouts.length} tâches ajoutées : ${enumeration(ajouts.map((a) => a.titre))}.`
  const [a] = ajouts
  if (a.recurrence) return `Ajoutée, ${texteRecurrence(a.recurrence, aujourdhui)}.`
  const quand = a.jour ? ` pour ${nomDuJour(a.jour, aujourdhui)}` : ""
  let rappel = ""
  if (a.rappel) {
    const instant = new Date(a.rappel)
    const jourRappel = momentParis(instant).jour
    rappel = jourRappel === a.jour || (!a.jour && jourRappel === aujourdhui)
      ? `, rappel à ${libelleHeure(instant)}`
      : `, rappel ${nomDuJour(jourRappel, aujourdhui)} à ${libelleHeure(instant)}`
  }
  return `Ajoutée${quand}${rappel}.`
}

export const PAS_TROUVEE = "Je n'ai pas trouvé cette tâche dans ta liste."

/** « « Appeler le garage » cochée. », « 2 tâches supprimées : A et B. », « « A » déplacée à lundi 7 décembre. » */
export const phraseCibles = (
  action: "terminer" | "supprimer" | "deplacer",
  titres: string[],
  jour?: string,
  aujourdhui?: string,
): string => {
  if (titres.length === 0) return PAS_TROUVEE
  const fait = action === "terminer" ? "cochée" : action === "supprimer" ? "supprimée" : "déplacée"
  const ou = action === "deplacer" && jour && aujourdhui ? ` à ${nomDuJour(jour, aujourdhui)}` : ""
  if (titres.length === 1) return `« ${titres[0]} » ${fait}${ou}.`
  return `${titres.length} tâches ${fait}s${ou} : ${enumeration(titres)}.`
}

/** « Aujourd'hui : A, B et C. », « Rien de prévu demain. » */
export const phraseListe = (titres: string[], jour: string, aujourdhui: string): string => {
  const nom = nomDuJour(jour, aujourdhui)
  if (titres.length === 0) return `Rien de prévu ${nom}.`
  return `${majuscule(nom)} : ${enumeration(titres)}.`
}
