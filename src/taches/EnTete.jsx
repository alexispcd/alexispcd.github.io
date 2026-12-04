import { Box } from '@mui/material'
import AppHeader, { HEADER_HEIGHT } from '../components/AppHeader'

/**
 * Barre du haut d'une page de Tâches, comme dans le Cairn : fond plein bg derrière,
 * chevron retour et titre à gauche, trois points s'il y a des actions. Nommée pour
 * les transitions de page : elle reste en place pendant que la page glisse.
 */
const EnTete = ({ titre, onBack, actions, titreActions }) => (
  <>
    <Box sx={{
      position: 'fixed', top: 0, left: 0, right: 0, zIndex: 1100, pointerEvents: 'none',
      height: `calc(env(safe-area-inset-top, 0px) + ${HEADER_HEIGHT}px)`,
      bgcolor: 'background.default', viewTransitionName: 'app-header-fade',
    }} />
    <AppHeader
      titre={titre}
      onBack={onBack}
      actions={actions}
      titreActions={titreActions}
      feuilleDouce
      sx={{ position: 'fixed', top: 0, left: 0, right: 0, zIndex: 1200, pt: 'env(safe-area-inset-top, 0px)', viewTransitionName: 'app-header' }}
    />
  </>
)

export default EnTete
