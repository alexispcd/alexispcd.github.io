import { Box } from '@mui/material'
import { space } from '../styles/tokens'
import CarteSysteme from './CarteSysteme'
import { HAUTEUR_ECRAN } from '../lib/hauteurEcran'

// Écran système plein écran : la CarteSysteme centrée, comme la connexion.
const EcranSysteme = (props) => (
  <Box sx={{
    height: HAUTEUR_ECRAN,
    bgcolor: 'background.default',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
    px: space[16],
    pb: '60px',
    boxSizing: 'border-box',
  }}>
    <CarteSysteme {...props} />
  </Box>
)

export default EcranSysteme
