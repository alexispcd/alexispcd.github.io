// Données passées d'une page à la suivante, pour qu'elle arrive remplie au lieu de
// relancer une barre de chargement juste après une autre (lot des doubles chargements).
// La page qui part dépose la donnée fraîche (lue sous sa propre attente) ; la page qui
// arrive la reprend une seule fois au montage. Un dépôt pas repris vite est ignoré :
// jamais de donnée périmée, sans dépôt la page lit comme avant.

export const DELAI_PASSAGE_MS = 5000

const depots = new Map()

/** Clés des dépôts. */
export const cles = {
  planCourant: 'training:plan-courant',
  plan: (id) => `training:plan:${id}`,
  seanceTraining: (id) => `training:seance:${id}`,
  seanceRenfo: (id) => `renfo:seance:${id}`,
  // Demande d'adaptation (« Sauter et adapter ») passée au dashboard du plan.
  adaptation: (planId) => `training:adaptation:${planId}`,
}

export const deposer = (cle, valeur, maintenant = Date.now()) => {
  if (valeur == null) return
  depots.set(cle, { valeur, a: maintenant })
}

/** La valeur déposée, ou null : absente ou trop ancienne. Le dépôt est retiré. */
export const reprendre = (cle, maintenant = Date.now()) => {
  const depot = depots.get(cle)
  depots.delete(cle)
  if (!depot || maintenant - depot.a > DELAI_PASSAGE_MS) return null
  return depot.valeur
}

export const viderPassages = () => depots.clear()

/**
 * Plan Training lu juste avant de revenir au dashboard : déposé pour son adresse
 * (/training/plan/:id) et, s'il est en cours, pour /training.
 */
export const deposerPlan = (plan, maintenant = Date.now()) => {
  if (!plan?.id) return
  deposer(cles.plan(plan.id), plan, maintenant)
  if (plan.status === 'active') deposer(cles.planCourant, plan, maintenant)
}
