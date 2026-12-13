// Textes d'une ligne de l'Historique des plans (lot T3), sans React. Testé par
// historiquePlans.test.js. Les formateurs sont passés en paramètre pour rester pur.

/**
 * -> { termine, etat, course, suivi, temps, objectif }
 * - course : « Semi · dim 13 sept 2026 » ; suivi : « 9 semaines · 19 séances faites sur 27 ».
 * - temps : temps réel d'un plan terminé (race_time_sec), sinon null ; objectif : null sans objectif.
 */
export const lignePlan = (plan, { raceDistanceLabel, formatShortDayAnnee, formatGoalTime }) => {
  const termine = plan.status === 'completed'
  const semaines = plan.week_count ?? 0
  const faites = plan.done_count ?? 0
  const total = plan.session_count ?? 0
  return {
    termine,
    etat: termine ? 'Terminé' : 'Archivé',
    course: [raceDistanceLabel(plan.race_distance_m), formatShortDayAnnee(plan.race_date)].filter(Boolean).join(' · '),
    suivi: `${semaines} semaine${semaines > 1 ? 's' : ''} · ${faites} séance${faites > 1 ? 's' : ''} faite${faites > 1 ? 's' : ''} sur ${total}`,
    temps: termine && plan.race_time_sec ? formatGoalTime(plan.race_time_sec) : null,
    objectif: plan.goal_time_sec ? formatGoalTime(plan.goal_time_sec) : null,
  }
}
