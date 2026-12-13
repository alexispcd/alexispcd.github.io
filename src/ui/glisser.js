import { keyframes } from '@emotion/react'
import { MouseSensor, TouchSensor, defaultDropAnimationSideEffects, useSensor, useSensors } from '@dnd-kit/core'
import { EASE } from '../styles/motion'

/**
 * Glisser-déposer commun (dnd-kit), réglé sur celui de Repas : appui long de 280 ms,
 * tolérance de 8 px (le défilement reste libre avant), copie soulevée à 106 % et
 * inclinée de 2° avec une ombre portée, retour à sa place en 220 ms. Sans vibration :
 * Safari ne peut pas vibrer hors d'un geste. Utilisé par la grille des Menus de Repas
 * et l'accueil de Tâches.
 */
export const APPUI_LONG = 280

// Ombre de l'élément soulevé, teinte de ink.
export const OMBRE_SOULEVEE = '0 14px 32px rgba(21, 23, 26, 0.22), 0 2px 6px rgba(21, 23, 26, 0.12)'

export const TRANSFORM_SOULEVE = 'scale(1.06) rotate(-2deg)'

export const soulever = keyframes`
  from { transform: none; box-shadow: 0 0 0 rgba(21, 23, 26, 0); }
  to { transform: ${TRANSFORM_SOULEVE}; box-shadow: ${OMBRE_SOULEVEE}; }
`

/** Animation de la copie lâchée vers sa place (null : pas d'animation). */
export const animationRetour = (active) => (active
  ? { duration: 220, easing: EASE, sideEffects: defaultDropAnimationSideEffects({ styles: { active: { opacity: '0.5' } } }) }
  : null)

/** Capteurs : doigt et souris, après l'appui long. */
export const useCapteursGlisser = () => useSensors(
  useSensor(TouchSensor, { activationConstraint: { delay: APPUI_LONG, tolerance: 8 } }),
  useSensor(MouseSensor, { activationConstraint: { delay: APPUI_LONG, tolerance: 8 } }),
)
