// Repas ouvert depuis le Cairn. La géométrie de la barre d'onglets est partagée :
// src/ui/barreFlottante.js.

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
