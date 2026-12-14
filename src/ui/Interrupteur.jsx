import { opacity } from '../styles/tokens'
import { DURATION, transition } from '../styles/motion'
import Boite from './Boite'
import { useThemeCairn } from './themeCairn'

// Couleurs du Switch de MUI d'avant (thème du Cairn, couleur primary = ink) : pastille
// blanche ou grise au repos, ink une fois activé ; piste de la couleur de la pastille.
const COULEURS = {
  light: {
    pastille: '#fff',
    piste: '#000',
    pisteOpacite: 0.38,
    pastilleDesactivee: '#f5f5f5',
    pastilleCocheeDesactivee: 'color-mix(in srgb, var(--ink) 38%, white)',
    pisteDesactivee: 0.12,
  },
  dark: {
    pastille: '#e0e0e0',
    piste: '#fff',
    pisteOpacite: 0.3,
    pastilleDesactivee: '#757575',
    pastilleCocheeDesactivee: 'color-mix(in srgb, var(--ink) 45%, black)',
    pisteDesactivee: 0.2,
  },
}

const CALQUE = {
  content: '""',
  position: 'absolute',
  inset: 0,
  borderRadius: 'inherit',
  backgroundColor: 'currentColor',
  opacity: 0,
  pointerEvents: 'none',
  transition: transition('opacity', DURATION.effacement),
}

/**
 * Interrupteur (remplace Switch de MUI, même dessin) : une vraie case à cocher
 * `role="switch"`, invisible, posée sur la pastille qui glisse.
 * - checked, onChange(event, checked), disabled, id ; sx sur l'enveloppe.
 */
const Interrupteur = ({ checked = false, onChange, disabled = false, id, sx, ...rest }) => {
  const { palette } = useThemeCairn()
  const c = COULEURS[palette.mode]
  const couleurPastille = disabled
    ? (checked ? c.pastilleCocheeDesactivee : c.pastilleDesactivee)
    : (checked ? 'var(--ink)' : c.pastille)
  const opacitePiste = disabled ? c.pisteDesactivee : (checked ? 0.5 : c.pisteOpacite)

  return (
    <Boite
      component="span"
      sx={[{
        display: 'inline-flex',
        width: 58,
        height: 38,
        overflow: 'hidden',
        padding: '12px',
        boxSizing: 'border-box',
        position: 'relative',
        flexShrink: 0,
        zIndex: 0,
        verticalAlign: 'middle',
      }, sx]}
    >
      <Boite
        component="span"
        sx={{
          position: 'absolute',
          top: 0,
          left: 0,
          zIndex: 1,
          display: 'inline-flex',
          padding: '9px',
          borderRadius: '50%',
          color: couleurPastille,
          transform: checked ? 'translateX(20px)' : 'none',
          transition: transition(['left', 'transform'], DURATION.fade),
          '&::after': CALQUE,
          '&:active::after': { opacity: disabled ? 0 : opacity.appui, transition: transition('opacity', DURATION.press) },
          '@media (prefers-reduced-motion: reduce)': { '&, &::after, &:active::after': { transition: 'none' } },
        }}
      >
        <Boite
          component="input"
          type="checkbox"
          role="switch"
          id={id}
          checked={checked}
          disabled={disabled}
          onChange={(e) => onChange?.(e, e.target.checked)}
          sx={{
            position: 'absolute',
            top: 0,
            left: '-100%',
            width: '300%',
            height: '100%',
            margin: 0,
            padding: 0,
            opacity: 0,
            zIndex: 1,
            cursor: disabled ? 'default' : 'pointer',
          }}
          {...rest}
        />
        <Boite component="span" sx={{ width: 20, height: 20, borderRadius: '50%', backgroundColor: 'currentColor' }} />
      </Boite>
      <Boite
        component="span"
        sx={{
          width: '100%',
          height: '100%',
          borderRadius: '7px',
          zIndex: -1,
          backgroundColor: checked ? 'var(--ink)' : c.piste,
          opacity: opacitePiste,
          transition: transition(['opacity', 'background-color'], DURATION.fade),
        }}
      />
    </Boite>
  )
}

export default Interrupteur
