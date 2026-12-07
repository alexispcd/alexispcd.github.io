import { useSyncExternalStore } from 'react'
import { SPACE_BAS } from '../styles/tokens'
import { HAUTEUR_BARRE, placementBarre, rayonEcran } from './ecran'

// Marge basse de la zone sûre en px, mesurée sur un élément témoin (env() ne se lit
// pas en JavaScript).
const zoneSureBas = () => {
  const temoin = document.createElement('div')
  temoin.style.cssText = 'position:fixed;visibility:hidden;padding-bottom:env(safe-area-inset-bottom, 0px)'
  document.body.appendChild(temoin)
  const valeur = parseFloat(getComputedStyle(temoin).paddingBottom) || 0
  temoin.remove()
  return valeur
}

const installee = () =>
  window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true

let courant = null
const lire = () => {
  const suivant = placementBarre({
    bordABord: installee() && zoneSureBas() > 0,
    rayon: rayonEcran(window.screen.width, window.screen.height),
  })
  if (!courant || courant.cote !== suivant.cote || courant.bas !== suivant.bas) courant = suivant
  return courant
}

const abonner = (rappel) => {
  window.addEventListener('resize', rappel)
  return () => window.removeEventListener('resize', rappel)
}

/** Placement de la barre d'onglets, relu quand la fenêtre change de taille. */
export const useBarre = () => useSyncExternalStore(abonner, lire)

/** Place à laisser sous le contenu d'un onglet pour qu'il ne passe pas sous la barre. */
export const useEspaceBarre = () => {
  const { bas } = useBarre()
  const base = bas == null ? SPACE_BAS : `${bas}px`
  return `calc(${base} + ${HAUTEUR_BARRE + 16}px)`
}
