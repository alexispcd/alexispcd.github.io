// Saisir mon temps (lot T4) : temps proposé à l'ouverture de la feuille et textes.
// Pur, sans React ; testé par tempsCourse.test.js.

import { formatShortDay, formatShortDayAnnee } from '../../../lib/dates.js'
import { raceDistanceLabel } from '../constants.js'
import { nomSource } from '../../../../supabase/functions/_shared/sources/catalog.ts'

/** « Auray Vannes · semi du dim 13 sept 2026 ». */
export const sousTitreTemps = (plan) => {
  const distance = raceDistanceLabel(plan.race_distance_m)
  const libelle = distance === 'Semi' || distance === 'Marathon' ? distance.toLowerCase() : distance
  return `${plan.race_name} · ${libelle ? `${libelle} du ` : ''}${formatShortDayAnnee(plan.race_date)}`
}

/** La course a-t-elle eu lieu (jour de course compris) ? */
export const courseCourue = (plan, aujourdhui) => Boolean(plan.race_date) && plan.race_date <= aujourdhui

/** Faut-il chercher l'activité dans la source ? Seulement sans temps déjà saisi. */
export const chercherDansSource = (plan, aujourdhui) =>
  !plan.race_time_sec && Boolean(plan.source) && courseCourue(plan, aujourdhui)

/**
 * Temps proposé et sa légende, dans l'ordre : temps déjà saisi, activité de la source le
 * jour de la course (la plus proche de la distance, première de la liste), objectif,
 * sinon 5:00 /km sur la distance.
 * - candidats : activités renvoyées par la source, ou null (pas cherché, ou échec).
 */
export const tempsPropose = (plan, candidats = null) => {
  if (plan.race_time_sec > 0) return { secondes: plan.race_time_sec, legende: 'Ton temps enregistré.' }
  const activite = (candidats ?? []).find((c) => c.duration_sec > 0)
  if (activite) {
    return {
      secondes: Math.round(activite.duration_sec),
      legende: `Repris de ${nomSource(plan.source)}, activité du ${formatShortDay(activite.date)}.`,
    }
  }
  if (plan.goal_time_sec > 0) return { secondes: plan.goal_time_sec, legende: 'Ton objectif, à ajuster.' }
  return { secondes: Math.round((plan.race_distance_m / 1000) * 300), legende: null }
}
