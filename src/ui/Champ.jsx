import { useLayoutEffect, useRef } from 'react'
import { textStyles } from '../styles/tokens'
import Boite from './Boite'
import { useThemeCairn } from './themeCairn'

// Styles de l'ancien InputBase de MUI, repris tels quels : un conteneur (div) qui porte
// `sx`, le vrai champ dedans (`& input`, `& textarea` dans sx pour le viser).
const RACINE = {
  ...textStyles.corps,
  fontSize: '16px', // 16 px dans les champs : en dessous, Safari zoome au focus
  color: 'var(--ink)',
  lineHeight: '1.4375em',
  boxSizing: 'border-box',
  position: 'relative',
  cursor: 'text',
  display: 'inline-flex',
  alignItems: 'center',
}


const CHAMP = {
  font: 'inherit',
  letterSpacing: 'inherit',
  color: 'currentColor',
  padding: '4px 0 5px',
  border: '0',
  boxSizing: 'content-box',
  background: 'none',
  height: '1.4375em',
  margin: 0,
  WebkitTapHighlightColor: 'transparent',
  display: 'block',
  minWidth: 0,
  width: '100%',
  '&:focus': { outline: '0' },
  '&:invalid': { boxShadow: 'none' },
  '&::-webkit-search-decoration': { WebkitAppearance: 'none' },
}

const MULTILIGNE = { height: 'auto', resize: 'none', padding: 0 }

/**
 * Hauteur d'un champ multiligne ajustée à son contenu, entre `minRows` et `maxRows`
 * lignes (comme TextareaAutosize de MUI), relue à chaque saisie et quand la largeur change.
 */
const useHauteurAuto = (ref, actif, valeur, minRows, maxRows) => {
  useLayoutEffect(() => {
    const el = ref.current
    if (!actif || !el) return undefined
    const ajuster = () => {
      el.style.height = 'auto'
      const contenu = el.scrollHeight
      const ligne = parseFloat(getComputedStyle(el).lineHeight) || 0
      let hauteur = Math.max(contenu, (minRows ?? 1) * ligne)
      if (maxRows) hauteur = Math.min(hauteur, maxRows * ligne)
      el.style.height = `${hauteur}px`
      el.style.overflow = hauteur < contenu ? '' : 'hidden'
    }
    ajuster()
    const observateur = new ResizeObserver(ajuster)
    observateur.observe(el)
    return () => observateur.disconnect()
  }, [ref, actif, valeur, minRows, maxRows])
}

/**
 * Champ de saisie sans style (remplace InputBase de MUI). `sx` sur le conteneur,
 * `inputProps` sur le champ ; `multiline` en fait un textarea qui grandit avec le texte
 * (`minRows`, `maxRows`). Toucher le conteneur met le focus dans le champ.
 */
const Champ = ({
  value, onChange, onKeyDown, onFocus, onBlur, placeholder, type, id, readOnly, autoFocus, disabled,
  multiline = false, minRows, maxRows, inputProps, sx, className, ...props
}) => {
  const ref = useRef(null)
  useHauteurAuto(ref, multiline, value, minRows, maxRows)
  const sombre = useThemeCairn().palette.mode === 'dark'

  return (
    <Boite
      className={className}
      onClick={(e) => {
        if (e.target === e.currentTarget) ref.current?.focus()
      }}
      {...props}
      sx={[RACINE, multiline && { padding: '4px 0 5px' }, disabled && { cursor: 'default', color: 'text.disabled' }, sx]}
    >
      <Boite
        component={multiline ? 'textarea' : 'input'}
        ref={ref}
        value={value}
        onChange={onChange}
        onKeyDown={onKeyDown}
        onFocus={onFocus}
        onBlur={onBlur}
        placeholder={placeholder}
        type={multiline ? undefined : (type ?? 'text')}
        rows={multiline ? (minRows ?? 1) : undefined}
        id={id}
        readOnly={readOnly}
        autoFocus={autoFocus}
        disabled={disabled}
        {...inputProps}
        sx={[CHAMP, { '&::placeholder': { color: 'currentColor', opacity: sombre ? 0.5 : 0.42 } }, multiline && MULTILIGNE]}
      />
    </Boite>
  )
}

export default Champ
