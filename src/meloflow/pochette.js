import { lignesPochette } from './playlist'

// Pochette d'une playlist, dessinée dans le navigateur : mosaïque de 4 pochettes
// d'album (une seule en plein s'il y en a moins), le mois et l'année en bas à
// gauche (ou le nom du mood et « Meloflow »). JPEG en base64 de moins de 256 Ko,
// comme Spotify l'exige. Une pochette qui ne se charge pas, ou un canvas que le
// navigateur refuse de lire, donne null : Spotify garde alors sa propre mosaïque.

const TAILLE = 640
const MAX_BASE64 = 250 * 1024

const charger = (src) => new Promise((resolve, reject) => {
  const img = new Image()
  img.crossOrigin = 'anonymous'
  img.onload = () => resolve(img)
  img.onerror = reject
  img.src = src
})

/**
 * JPEG en base64 (sans l'en-tête data:), ou null. Ne lève jamais. `mois` :
 * « AAAA-MM-01 », ou les deux lignes du texte (playlist de mood).
 */
export const dessinerPochette = async (images, mois) => {
  try {
    if (images.length === 0) return null
    const quatre = images.length >= 4
    const chargees = await Promise.all((quatre ? images.slice(0, 4) : images.slice(0, 1)).map(charger))
    const canvas = document.createElement('canvas')
    canvas.width = TAILLE
    canvas.height = TAILLE
    const ctx = canvas.getContext('2d')
    const cote = quatre ? TAILLE / 2 : TAILLE
    chargees.forEach((img, i) => ctx.drawImage(img, (i % 2) * cote, Math.floor(i / 2) * cote, cote, cote))

    // Voile en bas pour la lisibilité du texte.
    const voile = ctx.createLinearGradient(0, TAILLE * 0.55, 0, TAILLE)
    voile.addColorStop(0, 'rgba(0,0,0,0)')
    voile.addColorStop(1, 'rgba(0,0,0,0.55)')
    ctx.fillStyle = voile
    ctx.fillRect(0, 0, TAILLE, TAILLE)

    const [nom, annee] = Array.isArray(mois) ? mois : lignesPochette(mois)
    await document.fonts?.ready
    ctx.fillStyle = '#fff'
    ctx.textBaseline = 'alphabetic'
    ctx.font = '800 92px "Schibsted Grotesk", system-ui, sans-serif'
    ctx.fillText(nom, 40, TAILLE - 132, TAILLE - 80)
    ctx.fillText(annee, 40, TAILLE - 40, TAILLE - 80)

    for (const qualite of [0.85, 0.7, 0.55, 0.4]) {
      const base64 = canvas.toDataURL('image/jpeg', qualite).split(',')[1]
      if (base64 && base64.length <= MAX_BASE64) return base64
    }
    return null
  } catch (err) {
    console.error('[meloflow] pochette :', err)
    return null
  }
}
