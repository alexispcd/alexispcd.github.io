import { Box } from '@mui/material'
import TuileCloche from './TuileCloche'

// Chargement de Repas : la tuile et la cloche de l'écran de démarrage d'iOS, à la même
// place (96 px, centre 20 px au-dessus du milieu), pour enchaîner sans saut.
const ChargementRepas = () => (
  <Box
    role="status"
    aria-label="Chargement de Repas"
    sx={{
      height: '100dvh', bgcolor: 'background.default',
      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
    }}
  >
    <TuileCloche sx={{ mb: '40px' }} />
  </Box>
)

export default ChargementRepas
