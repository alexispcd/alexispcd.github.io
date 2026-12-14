import { textStyles } from '../styles/tokens'
import Boite from './Boite'

// Variantes du Design System, et anciennes variantes de MUI rabattues sur les plus
// proches (mêmes valeurs que l'ancien thème MUI, vérifiées le 14 décembre 2026).
const STYLES = {
  ...textStyles,
  etiquette: { ...textStyles.etiquette, textTransform: 'uppercase' },
  h1: textStyles['titre-app'],
  h2: textStyles['titre-section'],
  h3: textStyles['titre-section'],
  h4: textStyles['titre-section'],
  h5: textStyles['titre-section'],
  h6: textStyles['titre-barre'],
  subtitle1: textStyles['corps-fort'],
  subtitle2: textStyles['corps-fort'],
  body1: textStyles.corps,
  body2: textStyles.corps,
  caption: textStyles.legende,
  overline: { ...textStyles.etiquette, textTransform: 'uppercase' },
  button: { ...textStyles.bouton, textTransform: 'none' },
}

// Élément par défaut de chaque variante (celui de l'ancien thème MUI), span sinon.
const ELEMENTS = {
  'titre-app': 'h1',
  'titre-section': 'h2',
  'titre-barre': 'h2',
  'chiffre-widget': 'p',
  chiffre: 'p',
  'corps-fort': 'p',
  corps: 'p',
  secondaire: 'p',
  legende: 'p',
  'titre-player': 'h2',
  'chiffre-player': 'p',
  'chiffre-player-moyen': 'p',
  h1: 'h1',
  h2: 'h2',
  h3: 'h3',
  h4: 'h4',
  h5: 'h5',
  h6: 'h6',
  subtitle1: 'h6',
  subtitle2: 'h6',
  body1: 'p',
  body2: 'p',
}

/**
 * Texte du Design System (remplace Typography de MUI) : `variant` (corps par défaut),
 * `component` pour changer d'élément, `noWrap` (une ligne coupée), `sx` par-dessus. Marges à zéro.
 */
const COUPE = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }

const Texte = ({ variant = 'body1', component, noWrap = false, sx, ...props }) => (
  <Boite
    component={component ?? ELEMENTS[variant] ?? 'span'}
    sx={[{ margin: 0 }, STYLES[variant], noWrap && COUPE, sx]}
    {...props}
  />
)

export default Texte
