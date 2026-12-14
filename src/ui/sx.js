// Traducteur de la prop `sx` (sortie de MUI) : un objet de style écrit comme pour MUI
// devient un objet CSS pour Emotion. Pur, testé (sx.test.js).
// Ce qu'il reprend de MUI : raccourcis (p, mx, bgcolor...), espacements en multiples
// de 8, rayons numériques en multiples de 12, bordures numériques, tailles en fraction,
// couleurs par nom de jeton ou d'alias de palette, valeurs en fonction du thème.
// Les couleurs deviennent des variables CSS (var(--ink)) : le thème clair ou sombre
// est porté par les variables posées sur :root, rien n'est recalculé au changement.
import { colors } from '../styles/tokens.js'

const ESPACEMENT = 8
const RAYON = 12

const RACCOURCIS = {
  p: ['padding'],
  pt: ['paddingTop'],
  pr: ['paddingRight'],
  pb: ['paddingBottom'],
  pl: ['paddingLeft'],
  px: ['paddingLeft', 'paddingRight'],
  py: ['paddingTop', 'paddingBottom'],
  paddingX: ['paddingLeft', 'paddingRight'],
  paddingY: ['paddingTop', 'paddingBottom'],
  m: ['margin'],
  mt: ['marginTop'],
  mr: ['marginRight'],
  mb: ['marginBottom'],
  ml: ['marginLeft'],
  mx: ['marginLeft', 'marginRight'],
  my: ['marginTop', 'marginBottom'],
  marginX: ['marginLeft', 'marginRight'],
  marginY: ['marginTop', 'marginBottom'],
  bgcolor: ['backgroundColor'],
}

const ESPACES = new Set([
  'padding', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft',
  'margin', 'marginTop', 'marginRight', 'marginBottom', 'marginLeft',
  'gap', 'rowGap', 'columnGap',
])

const COULEURS = new Set([
  'color', 'backgroundColor', 'borderColor', 'borderTopColor', 'borderRightColor',
  'borderBottomColor', 'borderLeftColor', 'outlineColor',
])

const BORDURES = new Set(['border', 'borderTop', 'borderRight', 'borderBottom', 'borderLeft', 'outline'])

const TAILLES = new Set(['width', 'height', 'minWidth', 'maxWidth', 'minHeight', 'maxHeight'])

// Valeurs de MUI par défaut que le code lit encore (thème MUI d'avant, sans réglage).
const MUI_PAR_DEFAUT = {
  light: { disabled: 'rgba(0, 0, 0, 0.38)', hover: 'rgba(0, 0, 0, 0.04)' },
  dark: { disabled: 'rgba(255, 255, 255, 0.5)', hover: 'rgba(255, 255, 255, 0.08)' },
}

const v = (jeton) => `var(--${jeton})`

/**
 * Palette du thème en variables CSS, avec les alias de l'ancien thème MUI
 * (text.secondary, primary.main...) et `mode`. Les valeurs propres à un mode (text.disabled)
 * sont écrites en dur.
 */
export const paletteDe = (mode) => {
  const neutre = { main: v('ink'), light: v('chip'), dark: v('ink'), contrastText: v('on-ink') }
  return {
    mode,
    ...Object.fromEntries(Object.keys(colors[mode]).map((nom) => [nom, v(nom)])),
    primary: neutre,
    secondary: neutre,
    error: neutre,
    warning: neutre,
    success: neutre,
    info: neutre,
    background: { default: v('bg'), paper: v('surface') },
    text: { primary: v('ink'), secondary: v('muted'), disabled: MUI_PAR_DEFAUT[mode].disabled },
    action: { hover: MUI_PAR_DEFAUT[mode].hover },
    divider: v('line'),
  }
}

/** Objet thème passé aux valeurs en fonction : `(t) => t.palette.chip`. */
export const themeDe = (mode) => ({ palette: paletteDe(mode) })

const lire = (objet, chemin) => chemin.split('.').reduce((o, k) => (o == null ? undefined : o[k]), objet)

/** 'muted' -> 'var(--muted)', 'text.secondary' -> 'var(--muted)', '#fff' -> '#fff'. */
export const couleur = (valeur, theme) => {
  if (typeof valeur !== 'string') return valeur
  const trouvee = lire(theme.palette, valeur)
  return typeof trouvee === 'string' ? trouvee : valeur
}

const valeurDe = (cle, valeur, theme) => {
  if (typeof valeur === 'function') valeur = valeur(theme)
  if (valeur == null) return valeur
  if (COULEURS.has(cle)) return couleur(valeur, theme)
  if (typeof valeur !== 'number') return valeur
  if (ESPACES.has(cle)) return `${valeur * ESPACEMENT}px`
  if (cle === 'borderRadius') return `${valeur * RAYON}px`
  if (BORDURES.has(cle)) return `${valeur}px solid`
  if (TAILLES.has(cle)) return valeur > 0 && valeur <= 1 ? `${valeur * 100}%` : valeur
  if (cle === 'boxShadow') return 'none'
  return valeur
}

const estObjet = (x) => x != null && typeof x === 'object' && !Array.isArray(x)

/**
 * Traduit un `sx` (objet, fonction du thème, tableau, ou rien) en objet CSS pour Emotion.
 * Les objets imbriqués (sélecteurs, @media) sont traduits de la même façon.
 */
export const traduireSx = (sx, theme) => {
  if (sx == null || sx === false) return undefined
  if (typeof sx === 'function') return traduireSx(sx(theme), theme)
  if (Array.isArray(sx)) {
    return sx.reduce((acc, s) => {
      const t = traduireSx(s, theme)
      return t ? fusionner(acc, t) : acc
    }, {})
  }
  const sortie = {}
  for (const [cle, brute] of Object.entries(sx)) {
    if (estObjet(brute)) {
      sortie[cle] = traduireSx(brute, theme)
      continue
    }
    const cibles = RACCOURCIS[cle] ?? [cle]
    for (const cible of cibles) {
      const valeur = valeurDe(cible, brute, theme)
      if (valeur != null) sortie[cible] = valeur
    }
  }
  return sortie
}

/** Fusion profonde de deux objets CSS (le second l'emporte). */
export const fusionner = (a, b) => {
  const sortie = { ...a }
  for (const [cle, valeur] of Object.entries(b)) {
    sortie[cle] = estObjet(valeur) && estObjet(sortie[cle]) ? fusionner(sortie[cle], valeur) : valeur
  }
  return sortie
}
