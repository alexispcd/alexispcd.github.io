// Partages Jow. Un partage copié depuis l'app Jow ressemble à :
// « Saucisse & lentilles - Un plat ultra réconfortant… 🧡 Jow, l'appli de recettes qui
// fait toutes vos courses ! https://app.jow.com/EC0U?action=recipe&recipeId=5ff0…&source=jow »
// Les anciens liens jow.fr/recipes/<slug>-<id> sont aussi lus.

const LIEN = /https?:\/\/[^\s]*jow\.(?:com|fr)[^\s]*/g
// Ligne de pub ajoutée par Jow, coupée là où elle commence.
const PUB = /🧡|jow, l.appli/iu
const sansPub = (ligne) => ligne.split(PUB)[0].trim()

const majuscule = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s)

const nomDuSlug = (slug) => {
  const morceaux = slug.replace(/\/$/, '').split('-')
  if (morceaux.length > 1 && /\d/.test(morceaux[morceaux.length - 1])) morceaux.pop()
  return morceaux.join(' ')
}

/**
 * Recettes trouvées dans un texte collé : [{ nom, url, recetteId }], une par lien, sans
 * doublon. Le nom est pris avant le lien (avant « - » s'il y a une accroche), sinon dans
 * le slug d'un ancien lien. recetteId : recipeId du lien, sinon son slug.
 */
export const lireJow = (texte) => {
  const t = texte || ''
  const trouvees = []
  let debut = 0
  for (const m of t.matchAll(LIEN)) {
    const url = m[0]
    const avant = t.slice(debut, m.index)
    debut = m.index + url.length
    const id = url.match(/recipeId=([a-z0-9]+)/i)?.[1]
    const slug = url.match(/\/recipes\/([^?#\s]+)/)?.[1]
    const lignes = avant.split('\n').map(sansPub).filter(Boolean)
    let nom = lignes.length ? lignes[0].split(/\s[-\u2013]\s/)[0].trim() : ''
    if (!nom && slug) nom = nomDuSlug(slug)
    const recetteId = id ?? slug ?? null
    if (trouvees.some((r) => r.recetteId === recetteId && recetteId)) continue
    trouvees.push({ nom: majuscule(nom), url, recetteId })
  }
  return trouvees
}

/**
 * Texte d'un collage, tous formats réunis : sur iOS, un partage Jow copié met le texte
 * et le lien dans deux éléments distincts du presse-papiers, et un collage ordinaire ne
 * donne que le texte.
 */
export const texteDuCollage = (presse) => {
  if (!presse) return ''
  const morceaux = []
  const types = ['text/plain', 'text/uri-list', 'URL', 'public.url', 'text/html', ...Array.from(presse.types || [])]
  for (const type of types) {
    let v
    try {
      v = presse.getData(type) || ''
    } catch {
      v = ''
    }
    if (type === 'text/html') v = v.match(/https?:\/\/[^"'\s<>]*jow\.(?:com|fr)[^"'\s<>]*/)?.[0]?.replace(/&amp;/g, '&') ?? ''
    if (v && !morceaux.includes(v)) morceaux.push(v)
  }
  return morceaux.join('\n')
}
