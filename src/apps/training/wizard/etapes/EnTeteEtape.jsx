import { Box, Typography } from '@mui/material'
import { space } from '../../../../styles/tokens'

/** Titre de la question d'une étape et sa sous-ligne en secondaire. */
const EnTeteEtape = ({ titre, sousLigne }) => (
  <Box sx={{ display: 'flex', flexDirection: 'column', gap: space[4], px: space[4] }}>
    <Typography variant="titre-section" component="h1">{titre}</Typography>
    {sousLigne && <Typography variant="secondaire" sx={{ color: 'muted' }}>{sousLigne}</Typography>}
  </Box>
)

export default EnTeteEtape
