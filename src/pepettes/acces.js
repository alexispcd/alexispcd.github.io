// Accès à Pepettes : décision pure, testée par acces.test.js.
// Pepettes sert surtout sur la route, souvent sans réseau : un compte dont l'accès a
// déjà été vérifié sur ce téléphone entre aussi quand les droits ne peuvent pas être lus.

export const CLE_ACCES = 'pepettes-acces'

/**
 * `{ acces }` (droits lus) ou `{ erreur }`, avec `memo` (compte gardé au dernier accès
 * vérifié) : 'ouvrir', 'sans-module' ou 'echec'.
 */
export const decider = ({ userId, acces, erreur, reseau, memo }) => {
  if (acces) return acces.modules.includes('pepettes') ? 'ouvrir' : 'sans-module'
  if (erreur && reseau && memo === userId) return 'ouvrir'
  return 'echec'
}
