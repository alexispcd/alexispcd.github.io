import { opacity } from '../styles/tokens'
import { AGRANDISSEMENT, DURATION, transition } from '../styles/motion'
import Boite from './Boite'

// Remise à zéro d'un bouton natif (celle de ButtonBase de MUI).
const BASE = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  position: 'relative',
  boxSizing: 'border-box',
  WebkitTapHighlightColor: 'transparent',
  backgroundColor: 'transparent',
  outline: '0',
  border: '0',
  margin: 0,
  borderRadius: '0',
  padding: 0,
  cursor: 'pointer',
  userSelect: 'none',
  verticalAlign: 'middle',
  MozAppearance: 'none',
  WebkitAppearance: 'none',
  textDecoration: 'none',
  color: 'inherit',
  '&::-moz-focus-inner': { borderStyle: 'none' },
  '&.est-desactive': { pointerEvents: 'none', cursor: 'default' },
}

// Appui (lot P2) : calque de la couleur du texte à 8 % pendant le toucher, 150 ms à
// l'apparition, 300 ms à la disparition ; agrandissement de 3 % sans réduction des
// animations, retour en place par --retour-transition (ressort ou sobre).
// :active ne réagit sur iPhone qu'avec l'écouteur touchstart de src/main.jsx.
const APPUI = {
  transition: 'var(--retour-transition)',
  '@media (prefers-reduced-motion: no-preference)': {
    '&:active': {
      transform: `scale(${AGRANDISSEMENT})`,
      transition: transition('transform', DURATION.press),
    },
  },
  '&::after': {
    content: '""',
    position: 'absolute',
    inset: 0,
    borderRadius: 'inherit',
    backgroundColor: 'currentColor',
    opacity: 0,
    pointerEvents: 'none',
    transition: transition('opacity', DURATION.effacement),
  },
  '&:active::after': {
    opacity: opacity.appui,
    transition: transition('opacity', DURATION.press),
  },
  '@media (prefers-reduced-motion: reduce)': {
    '&, &::after, &:active::after': { transition: 'none' },
  },
}

const STYLE = [BASE, APPUI]

/**
 * Objet touchable de base (remplace ButtonBase de MUI) : bouton natif (type button)
 * sans style, avec l'appui du Design System. `href` en fait un lien ; un autre
 * `component` reçoit role button, tabIndex et Entrée ou Espace au clavier.
 * Désactivé : attribut disabled (bouton) ou aria-disabled, classe `est-desactive`.
 * Classe `appuyable` sur l'élément, pour les styles globaux (Repas). Focus clavier :
 * `:focus-visible` (remplace .Mui-focusVisible).
 */
const Appuyable = ({ component, href, disabled = false, className, sx, onClick, onKeyDown, tabIndex = 0, type, ...props }) => {
  const element = component ?? (href ? 'a' : 'button')
  const natif = element === 'button'
  const classes = ['appuyable', disabled && 'est-desactive', className].filter(Boolean).join(' ')

  const auClavier = (e) => {
    onKeyDown?.(e)
    if (natif || e.defaultPrevented || disabled || e.target !== e.currentTarget) return
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      onClick?.(e)
    }
  }

  const propsElement = natif
    ? { type: type ?? 'button', disabled, tabIndex: disabled ? -1 : tabIndex }
    : {
      ...(element === 'a' ? {} : { role: 'button' }),
      tabIndex: disabled ? -1 : tabIndex,
      'aria-disabled': disabled || undefined,
    }

  return (
    <Boite
      component={element}
      href={href}
      className={classes}
      onClick={disabled ? undefined : onClick}
      onKeyDown={auClavier}
      {...propsElement}
      {...props}
      sx={[...STYLE, sx]}
    />
  )
}

export default Appuyable
