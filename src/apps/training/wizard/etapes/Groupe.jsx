import { Box } from '@mui/material'
import { space } from '../../../../styles/tokens'

/** Groupe d'Option empilées à 8 px, nommé pour le lecteur d'écran. */
const Groupe = ({ label, children }) => (
  <Box role="group" aria-label={label} sx={{ display: 'flex', flexDirection: 'column', gap: space[8] }}>
    {children}
  </Box>
)

export default Groupe
