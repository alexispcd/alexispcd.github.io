// Récurrences des tâches : prochaines échéances. TypeScript pur, dates yyyy-MM-dd.

import { addDaysISO, dayTs, tsToISO } from "../training/weeks.ts"

export type Unite = "day" | "week" | "month"

const DATE = /^\d{4}-\d{2}-\d{2}$/

/** Vrai pour une date calendaire valide yyyy-MM-dd. */
export const estDate = (v: unknown): v is string =>
  typeof v === "string" && DATE.test(v) && tsToISO(dayTs(v)) === v

/** Ajoute des mois en ramenant au dernier jour du mois si besoin (31 janv + 1 mois = 28 ou 29 févr). */
export const ajouterMois = (iso: string, mois: number): string => {
  const [a, m, j] = iso.split("-").map(Number)
  const total = a * 12 + (m - 1) + mois
  const annee = Math.floor(total / 12)
  const moisIndex = total % 12
  const dernierJour = new Date(Date.UTC(annee, moisIndex + 1, 0)).getUTCDate()
  return tsToISO(Date.UTC(annee, moisIndex, Math.min(j, dernierJour)))
}

/** Échéance suivante d'une récurrence. */
export const echeanceSuivante = (iso: string, unite: Unite, nombre: number): string => {
  if (unite === "day") return addDaysISO(iso, nombre)
  if (unite === "week") return addDaysISO(iso, 7 * nombre)
  return ajouterMois(iso, nombre)
}

/**
 * Échéances arrivées (next_on <= aujourd'hui) et prochaine échéance à garder.
 * Une seule tâche est créée même si plusieurs échéances sont passées (app pas
 * ouverte, cron manqué) : la plus récente, pour ne pas empiler des retards.
 */
export const echeancesArrivees = (
  nextOn: string,
  unite: Unite,
  nombre: number,
  aujourdhui: string,
): { aCreer: string | null; prochaine: string } => {
  if (nextOn > aujourdhui) return { aCreer: null, prochaine: nextOn }
  let derniere = nextOn
  let prochaine = echeanceSuivante(nextOn, unite, nombre)
  while (prochaine <= aujourdhui) {
    derniere = prochaine
    prochaine = echeanceSuivante(prochaine, unite, nombre)
  }
  return { aCreer: derniere, prochaine }
}
