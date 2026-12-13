import { useSyncExternalStore } from 'react'
import { SPACE_BAS } from '../styles/tokens'
import { HAUTEUR_BARRE, placementBarre, rayonEcran } from './barreFlottante'

// Marge basse de la zone sûre en px, lue sur un témoin gardé dans la page (env() ne
// se lit pas en JavaScript). Sur iPhone, une app installée peut démarrer avec une
// zone sûre à 0, mise à jour juste après : le témoin est observé et la barre se
// replace dès qu'elle change (sinon elle restait en placement simple, trop basse).
let temoin = null
const lireTemoin = () => {
  if (!temoin) {
    temoin = document.createElement('div')
    temoin.setAttribute('aria-hidden', 'true')
    temoin.style.cssText = 'position:fixed;left:0;bottom:0;width:0;visibility:hidden;pointer-events:none;height:env(safe-area-inset-bottom, 0px)'
    document.body.appendChild(temoin)
  }
  return temoin
}
const zoneSureBas = () => lireTemoin().getBoundingClientRect().height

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
  const observateur = typeof ResizeObserver === 'function' ? new ResizeObserver(() => rappel()) : null
  observateur?.observe(lireTemoin())
  const evenements = ['resize', 'orientationchange', 'pageshow']
  evenements.forEach((e) => window.addEventListener(e, rappel))
  // Relu une fois la première image affichée, au cas où rien ne se déclenche.
  const image = requestAnimationFrame(rappel)
  return () => {
    observateur?.disconnect()
    evenements.forEach((e) => window.removeEventListener(e, rappel))
    cancelAnimationFrame(image)
  }
}

/** Placement de la barre d'onglets, relu quand la fenêtre ou la zone sûre change. */
export const useBarre = () => useSyncExternalStore(abonner, lire)

/** Place à laisser sous le contenu d'un onglet pour qu'il ne passe pas sous la barre. */
export const useEspaceBarre = () => {
  const { bas } = useBarre()
  const base = bas == null ? SPACE_BAS : `${bas}px`
  return `calc(${base} + ${HAUTEUR_BARRE + 16}px)`
}
