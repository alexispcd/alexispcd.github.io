import { useEffect, useState, useSyncExternalStore } from 'react'

// Le manque montré sous un champ ({ champ, raison }) : un seul à la fois, lu par le champ.
let courant = null
const abonnes = new Set()
const publier = (manque) => {
  courant = manque
  abonnes.forEach((f) => f())
}
const abonner = (f) => {
  abonnes.add(f)
  return () => abonnes.delete(f)
}

/** Raison à écrire sous le champ `id`, ou null (ManqueChamp, LigneSaisie). */
export const useManqueChamp = (id) => useSyncExternalStore(abonner, () => (id && courant?.champ === id ? courant.raison : null))

/**
 * Bouton d'envoi jamais désactivé (règle 52) : le toucher alors qu'il manque quelque
 * chose n'envoie rien et montre la `raison`, jusqu'à ce qu'elle change.
 * - raison : ce qui manque, ou null ; cle : la phrase repart cachée quand elle change
 *   (étape d'un assistant, mois affiché).
 * - tenter(action, champ) : lance l'action, sinon montre la raison. `champ` : id du champ
 *   à remplir. S'il est à l'écran, il prend le focus et la raison s'écrit sous lui, car le
 *   clavier couvre le bas de l'écran.
 * - phrase : la raison à afficher près du bouton, null quand elle est sous un champ.
 */
export const useManque = (raison, cle) => {
  const [essai, setEssai] = useState(null) // { raison, cle, champ } du dernier toucher
  const actif = Boolean(essai) && essai.raison === raison && essai.cle === cle
  if (essai && !actif) setEssai(null)
  const champ = actif ? essai.champ : null

  useEffect(() => {
    if (!champ) return undefined
    publier({ champ, raison })
    return () => publier(null)
  }, [champ, raison])

  const tenter = (action, id) => {
    if (!raison) return action()
    const element = id ? document.getElementById(id) : null
    setEssai({ raison, cle, champ: element ? id : null })
    element?.focus()
    return undefined
  }

  return { phrase: actif && !champ ? raison : null, tenter }
}
