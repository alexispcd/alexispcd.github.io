import { border, opacity, radius } from '../styles/tokens'
import { DURATION, transition } from '../styles/motion'
import { sansMouvement } from './appui'
import Boite from './Boite'

// Dessin choisi par Alexis le 22 décembre 2026 : la forme de l'iPhone, aux couleurs du Cairn.
const LARGEUR = 52
const HAUTEUR = 32
const MARGE = 3
const PASTILLE = HAUTEUR - 2 * MARGE

/**
 * Interrupteur : une vraie case à cocher `role="switch"`, invisible et haute de 44 px,
 * posée sur une piste `bar` (éteint) ou `ink` (allumé) où glisse une pastille.
 * - checked, onChange(event, checked), disabled, id ; sx sur l'enveloppe.
 */
const Interrupteur = ({ checked = false, onChange, disabled = false, id, sx, ...rest }) => (
  <Boite
    component="span"
    sx={[{
      position: 'relative', display: 'inline-flex', flexShrink: 0, verticalAlign: 'middle',
      width: LARGEUR, height: HAUTEUR, opacity: disabled ? 0.45 : 1,
    }, sx]}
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
        position: 'absolute', top: '-6px', left: 0, width: '100%', height: '44px', margin: 0, padding: 0,
        opacity: 0, zIndex: 1, cursor: disabled ? 'default' : 'pointer',
        '&:focus-visible + span': { outline: `${border.contour} solid var(--ink)`, outlineOffset: '2px' },
        '&:active:not(:disabled) + span::after': { opacity: opacity.appui, transition: transition('opacity', DURATION.press) },
      }}
      {...rest}
    />
    <Boite
      component="span"
      sx={{
        position: 'relative', width: '100%', height: '100%', borderRadius: radius.pill, color: checked ? 'on-ink' : 'ink',
        bgcolor: checked ? 'ink' : 'bar',
        transition: transition('background-color', DURATION.fade),
        ...sansMouvement(),
        '&::after': {
          content: '""', position: 'absolute', inset: 0, borderRadius: 'inherit', backgroundColor: 'currentColor',
          opacity: 0, pointerEvents: 'none', transition: transition('opacity', DURATION.effacement),
        },
      }}
    >
      <Boite
        component="span"
        sx={{
          position: 'absolute', top: MARGE, left: MARGE, width: PASTILLE, height: PASTILLE, borderRadius: '50%',
          bgcolor: checked ? 'on-ink' : '#fff', boxShadow: '0 1px 3px rgba(0, 0, 0, 0.25)',
          transform: checked ? `translateX(${LARGEUR - HAUTEUR}px)` : 'none',
          transition: transition(['transform', 'background-color'], DURATION.fade),
          ...sansMouvement(),
        }}
      />
    </Boite>
  </Boite>
)

export default Interrupteur
