// Changement d'onglet par la barre d'onglets : marqué au toucher, lu une fois par
// la page qui arrive, pour qu'elle apparaisse en douceur (Meloflow). Une arrivée par
// le geste retour ou une transition de page n'est pas marquée.

let marque = 0

export const marquerChangementOnglet = () => {
  marque = Date.now()
}

/** Vrai si un onglet vient d'être touché (moins de 600 ms) ; la marque est effacée. */
export const lireChangementOnglet = () => {
  const recent = Date.now() - marque < 600
  marque = 0
  return recent
}
