// Retour en chaîne : une page ouverte avec state.retour revient là, et son chevron
// rend à cette page son propre état (state.retourEtat), pour qu'elle garde à son tour
// son retour. Exemple : dashboard, Historique des séances, séance, Valider.

/**
 * État à passer en ouvrant une sous-page d'une séance (Valider, Modifier, Remplacer) :
 * son chevron revient à la séance (backTo) avec l'état qu'avait la séance.
 */
export const etatSousPage = (location) => ({ retourEtat: location.state ?? null })

/** État de la séance, gardé par une sous-page, pour y revenir avec replace. */
export const etatSeance = (location) => location.state?.retourEtat ?? null

/**
 * Revenir à la page d'où l'on vient après une action (enregistrer, supprimer) : on
 * remonte l'historique, pour que le geste retour ne retrouve pas un écran en double.
 * Page ouverte par un lien direct (pas d'entrée avant elle dans l'app) : replace vers
 * `cible`, avec `options` (state par exemple).
 */
export const revenir = (navigate, location, cible, options = {}) => {
  if (location.key !== 'default') navigate(-1, { direction: 'back' })
  else navigate(cible, { replace: true, direction: 'back', ...options })
}
