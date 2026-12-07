import { Box } from '@mui/material'
import AppHeader, { HEADER_HEIGHT } from '../components/AppHeader'
import { ouvertDepuisCairn } from './ecran'

const stockage = () => {
  try {
    return window.sessionStorage
  } catch {
    return { getItem: () => null, setItem: () => {} }
  }
}

// Lu une fois au chargement : le paramètre disparaît dès qu'on change d'onglet.
const depuisCairn = ouvertDepuisCairn(window.location.search, stockage())

/**
 * Barre du haut d'un onglet de Repas, comme dans le Cairn : fond plein bg derrière,
 * titre à gauche. Le chevron de retour vers le Cairn n'apparaît que si Repas a été
 * ouvert depuis le Cairn ; installé seul, Repas n'en a pas.
 */
const EnTete = ({ titre, actions, titreActions }) => (
  <>
    <Box sx={{
      position: 'fixed', top: 0, left: 0, right: 0, zIndex: 1100, pointerEvents: 'none',
      height: `calc(env(safe-area-inset-top, 0px) + ${HEADER_HEIGHT}px)`,
      bgcolor: 'background.default',
    }} />
    <AppHeader
      titre={titre}
      onBack={depuisCairn ? () => window.location.assign('/') : undefined}
      actions={actions}
      titreActions={titreActions}
      feuilleDouce
      sx={{ position: 'fixed', top: 0, left: 0, right: 0, zIndex: 1200, pt: 'env(safe-area-inset-top, 0px)' }}
    />
  </>
)

export default EnTete
