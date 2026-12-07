// Géométrie de la barre d'onglets flottante de Repas.
// Bord à bord (app installée sur un iPhone à bords arrondis) : capsule concentrique
// aux coins de l'écran, rayon de l'écran = écart au bord + rayon de la capsule (30).
// Sinon (Safari, ouverte depuis le Cairn sans bord arrondi) : 16 px des bords.

export const HAUTEUR_BARRE = 60
export const RAYON_BARRE = HAUTEUR_BARRE / 2
export const MARGE_BARRE = 6
export const ECART_SIMPLE = 16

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

/** Vrai quand Repas a été ouvert depuis le Cairn (`?depuis=cairn`), gardé pour la session. */
export const ouvertDepuisCairn = (search, stockage) => {
  const depuis = new URLSearchParams(search).get('depuis') === 'cairn'
  try {
    if (depuis) stockage.setItem('repas-depuis-cairn', '1')
    return depuis || stockage.getItem('repas-depuis-cairn') === '1'
  } catch {
    return depuis
  }
}
