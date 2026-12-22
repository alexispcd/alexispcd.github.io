// Vue de départ de la carte sans la position du téléphone : le dernier endroit utilisé,
// gardé sur l'appareil, sinon la France entière.

const CLE = 'cotes_dernier_lieu'
export const FRANCE = { lat: 46.6, lng: 2.4, zoom: 5 }
export const ZOOM_LIEU = 14

const valide = (v, max) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= max

export const garderLieu = ({ lat, lng }, stockage = globalThis.localStorage) => {
  try { stockage.setItem(CLE, JSON.stringify({ lat, lng })) } catch { /* stockage plein ou refusé */ }
}

export const vueDeRepli = (stockage = globalThis.localStorage) => {
  try {
    const lu = JSON.parse(stockage.getItem(CLE))
    if (valide(lu?.lat, 90) && valide(lu?.lng, 180)) return { lat: lu.lat, lng: lu.lng, zoom: ZOOM_LIEU }
  } catch { /* stockage illisible */ }
  return FRANCE
}
