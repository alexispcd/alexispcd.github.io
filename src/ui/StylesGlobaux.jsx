import { Global } from '@emotion/react'
import { colors, cssVars, textStyles } from '../styles/tokens'
import { DURATION, RESSORT, transition } from '../styles/motion'

// Styles globaux (remplacent CssBaseline de MUI et ses réglages de l'ancien thème) :
// variables du thème sur :root, retour en place de l'agrandissement, base de html et body.
const styles = (mode) => {
  const c = colors[mode]
  return {
    ':root': {
      ...cssVars(mode),
      // Retour en place après l'agrandissement, ajouté à chaque transition d'un objet
      // touchable (avecRetour de motion.js) : ressort, sinon sobre.
      '--retour-transition': transition('transform', DURATION.release),
    },
    // Ressort : courbe linear(), seulement là où elle est prise en charge.
    '@supports (transition-timing-function: linear(0, 1))': {
      ':root': { '--retour-transition': `transform ${DURATION.ressort}ms ${RESSORT}` },
    },
    html: {
      WebkitFontSmoothing: 'antialiased',
      MozOsxFontSmoothing: 'grayscale',
      boxSizing: 'border-box',
      WebkitTextSizeAdjust: '100%',
    },
    '*, *::before, *::after': { boxSizing: 'inherit' },
    'strong, b': { fontWeight: 700 },
    'html, body': {
      overscrollBehavior: 'none',
      WebkitTapHighlightColor: 'transparent',
    },
    body: {
      margin: 0,
      ...textStyles.corps,
      color: c.ink,
      backgroundColor: c.bg,
      fontVariantNumeric: 'tabular-nums',
      '&::backdrop': { backgroundColor: c.bg },
    },
  }
}

const STYLES = { light: styles('light'), dark: styles('dark') }

/** Styles globaux du thème affiché, à poser une fois par entrée (Cairn, Tâches, Repas, Pepettes). */
const StylesGlobaux = ({ dark }) => <Global styles={STYLES[dark ? 'dark' : 'light']} />

export default StylesGlobaux
