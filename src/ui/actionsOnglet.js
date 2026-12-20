import { useLayoutEffect } from 'react'

// Actions des trois points de l'onglet affiché (Repas et Meloflow). La barre du haut des onglets est
// montée une seule fois par la Racine (elle ne disparaît pas au changement d'onglet,
// son titre et ses trois points s'animent) : l'onglet lui passe ses actions ici.
// La Racine n'est prévenue que si un libellé ou un état change ; un toucher appelle
// toujours le dernier onClick reçu.
let courantes = []
let signature = ''
let instantane = []
const abonnes = new Set()

const poser = (actions) => {
  courantes = actions
  const sig = actions.map((a) => `${a.label}|${a.disabled ? 1 : 0}`).join('\n')
  if (sig === signature) return
  signature = sig
  instantane = actions.map((a, i) => ({
    label: a.label,
    disabled: a.disabled,
    onClick: () => courantes[i]?.onClick?.(),
  }))
  abonnes.forEach((f) => f())
}

export const abonnerActions = (f) => {
  abonnes.add(f)
  return () => abonnes.delete(f)
}
export const lireActions = () => instantane

/** Pose les actions de l'onglet tant qu'il est monté. */
export const useActionsOnglet = (actions) => {
  useLayoutEffect(() => {
    poser(actions ?? [])
  })
  useLayoutEffect(() => () => poser([]), [])
}
