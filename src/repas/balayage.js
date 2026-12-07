// Balayage d'une ligne vers la gauche (articles de Courses, plats) : calculs purs (testés).

/** Largeur révélée pour `n` bulles de 40 px, écart 8, marges 12 et 16 : 112 pour deux. */
export const largeurPour = (n) => n * 48 + 16

/** Largeur révélée d'un article de Courses (deux bulles). */
export const LARGEUR = largeurPour(2)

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
 * Part visible de chacune des `n` bulles pour un décalage, de 0 (cachée) à 1
 * (entière), en partant du bord : la bulle du bord sort la première, les autres
 * ensuite, décalées ; la dernière finit quand la ligne est ouverte.
 */
export const partsBulles = (v, n, largeur = largeurPour(n)) => {
  const p = borne(-v / largeur)
  const pas = n > 1 ? Math.min(0.35, 0.7 / (n - 1)) : 0
  return Array.from({ length: n }, (_, k) => {
    const debut = k * pas
    const fin = k === n - 1 ? 1 : debut + 0.625
    return borne((p - debut) / (fin - debut))
  })
}

/** Les deux bulles d'un article : la corbeille, au bord, sort avant le crayon. */
export const bulles = (v, largeur = LARGEUR) => {
  const [corbeille, crayon] = partsBulles(v, 2, largeur)
  return { corbeille, crayon }
}
