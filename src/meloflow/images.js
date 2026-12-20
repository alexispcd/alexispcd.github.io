import { useEffect, useState } from 'react'

// Pochettes attendues avant d'afficher une page (choix d'Alexis du 19 décembre 2026) :
// seulement celles du premier écran, 2 s au plus. Une image en échec ne bloque pas.

/** Images attendues au plus, et attente la plus longue. */
export const IMAGES_MAX = 15
export const DELAI_IMAGES_MS = 2000

const chargees = new Set()
const enCours = new Map()

const chargerUne = (url, creerImage) => {
  if (chargees.has(url)) return Promise.resolve()
  if (enCours.has(url)) return enCours.get(url)
  const promesse = new Promise((resolve) => {
    const img = creerImage()
    const fin = () => {
      chargees.add(url)
      enCours.delete(url)
      resolve()
    }
    img.onload = () => (img.decode ? img.decode().catch(() => {}).then(fin) : fin())
    img.onerror = () => {
      enCours.delete(url)
      resolve()
    }
    img.src = url
  })
  enCours.set(url, promesse)
  return promesse
}

/** Vrai si cette image a déjà été chargée (préchargée ou affichée). */
export const estChargee = (url) => chargees.has(url)

/** Note une image affichée par la page (onLoad d'une balise img). */
export const noterChargee = (url) => { if (url) chargees.add(url) }

/** Adresses retenues : valides, sans doublon, les `max` premières. */
export const adressesAAttendre = (urls, max = IMAGES_MAX) =>
  [...new Set((urls ?? []).filter((u) => typeof u === 'string' && u.length > 0))].slice(0, max)

/** Vrai si toutes ces images sont déjà chargées. */
export const toutesChargees = (urls) => adressesAAttendre(urls).every((u) => chargees.has(u))

/**
 * Charge les premières images et se résout quand elles sont prêtes, en échec, ou
 * au bout du délai. Ne lève jamais.
 */
export const prechargerImages = (urls, {
  max = IMAGES_MAX, delai = DELAI_IMAGES_MS, creerImage = () => new Image(),
} = {}) => {
  const liste = adressesAAttendre(urls, max)
  if (liste.length === 0 || typeof window === 'undefined') return Promise.resolve()
  return Promise.race([
    Promise.all(liste.map((u) => chargerUne(u, creerImage))),
    new Promise((resolve) => setTimeout(resolve, delai)),
  ]).then(() => {})
}

/** Vrai quand les images données sont prêtes (ou le délai passé). */
export const useImagesPretes = (urls) => {
  const liste = adressesAAttendre(urls)
  const cle = liste.join('|')
  const [faite, setFaite] = useState(null)
  useEffect(() => {
    if (!cle) return undefined
    let actif = true
    prechargerImages(cle.split('|')).then(() => { if (actif) setFaite(cle) })
    return () => { actif = false }
  }, [cle])
  return !cle || faite === cle || toutesChargees(liste)
}
