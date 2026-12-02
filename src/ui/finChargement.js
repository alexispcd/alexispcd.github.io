// Fin d'une attente de page : la BarreAttente `page` la marque juste avant de rendre
// la main, et la page qui se monte dans la foulée la lit une seule fois pour arriver
// en fondu (au lieu d'apparaître d'un coup). Une page montée sans attente juste
// avant (navigation ordinaire) ne fait pas de fondu : la transition de page suffit.

const FENETRE_MS = 400

let finA = -Infinity

/** Appelé par la BarreAttente `page` au moment où elle rend la main. */
export const marquerFinChargement = () => {
  finA = performance.now()
}

/** Vrai si une attente de page vient de finir ; la marque est consommée. */
export const consommerFinChargement = () => {
  const recente = performance.now() - finA < FENETRE_MS
  finA = -Infinity
  return recente
}
