// Géométrie des barres flottantes (onglets de Repas, BarreBas du Cairn et de Tâches).
// Bord à bord (app installée sur un iPhone à bords arrondis) : capsule concentrique
// aux coins de l'écran, rayon de l'écran = écart au bord + rayon de la capsule (30).
// Sinon (Safari, ouverte depuis le Cairn sans bord arrondi) : 16 px des bords.

export const HAUTEUR_BARRE = 60
export const RAYON_BARRE = HAUTEUR_BARRE / 2
export const MARGE_BARRE = 6
export const ECART_SIMPLE = 16
// Ombre portée d'une capsule flottante (barre du bas, onglets et boutons flottants de Repas).
export const OMBRE_FLOTTANTE = '0 8px 24px rgba(0, 0, 0, 0.14)'
// Fond flouté et ombre portée d'une capsule qui flotte au-dessus du contenu qui défile
// (exception au Design System, choisie pour Repas, étendue aux barres du bas le
// 13 décembre 2026 et aux boutons de la barre du haut le 14 décembre 2026).
export const FLOTTANT = {
  bgcolor: 'color-mix(in srgb, var(--surface) 90%, transparent)',
  backdropFilter: 'blur(18px)',
  WebkitBackdropFilter: 'blur(18px)',
  boxShadow: `${OMBRE_FLOTTANTE}, inset 0 0 0 1px var(--line)`,
}

// Rayons des écrans d'iPhone en points, par taille d'écran en portrait (même table
// que Pepettes). Inconnu : 55, le cas le plus courant.
const RAYONS = {
  '402x874': 62, '440x956': 62, '393x852': 55, '430x932': 55, '390x844': 47.33,
  '428x926': 53.33, '375x812': 39, '414x896': 41.5, '360x780': 44,
}

/** Rayon des coins de l'écran pour une taille donnée (largeur et hauteur en points). */
export const rayonEcran = (largeur, hauteur) => {
  const petit = Math.min(largeur, hauteur)
  const grand = Math.max(largeur, hauteur)
  return RAYONS[`${petit}x${grand}`] ?? 55
}

/**
 * Écarts de la barre : `cote` (gauche et droite) et `bas`, en px. Concentrique
 * seulement bord à bord, quand le rayon de l'écran laisse au moins 8 px d'écart.
 */
export const placementBarre = ({ bordABord, rayon }) => {
  const ecart = rayon - RAYON_BARRE
  if (bordABord && ecart >= 8) return { cote: ecart, bas: ecart, concentrique: true }
  return { cote: ECART_SIMPLE, bas: null, concentrique: false }
}
