// Balayage d'une ligne d'article vers la gauche : calculs purs (testés).

/** Largeur révélée quand la ligne est ouverte : deux bulles de 40 px, écart 8, marge 12. */
export const LARGEUR = 112

/** Au-delà de cette part de LARGEUR, une ligne lâchée s'ouvre. */
export const SEUIL = 0.4

const borne = (x) => Math.max(0, Math.min(1, x))

/**
 * Décalage de la ligne pendant le glissement : `depart` (0 fermée, -LARGEUR ouverte)
 * plus le déplacement du doigt, jamais vers la droite, freiné comme un élastique
 * au-delà de l'ouverture (30 % du surplus, 60 px de plus au plus).
 */
export const decalage = (depart, dx, largeur = LARGEUR) => {
  let v = Math.min(0, depart + dx)
  if (v < -largeur) v = -largeur + (v + largeur) * 0.3
  return Math.max(-(largeur + 60), v)
}

/** La ligne lâchée à ce décalage s'ouvre-t-elle ? */
export const ouvreApres = (v, largeur = LARGEUR) => v < -largeur * SEUIL

/**
 * Part visible de chaque bulle pour un décalage : la corbeille, au bord, sort la
 * première, le crayon ensuite. De 0 (cachée) à 1 (entière).
 */
export const bulles = (v, largeur = LARGEUR) => {
  const p = borne(-v / largeur)
  return { corbeille: borne(p * 1.6), crayon: borne((p - 0.35) / 0.65) }
}
