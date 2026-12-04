import { Box } from '@mui/material'
import { keyframes } from '@emotion/react'
import { radius, space } from '../styles/tokens'
import { COURBE_DOUCE, DOUX } from '../styles/motion'
import { sansMouvement } from '../ui/appui'

const apparition = keyframes`from { opacity: 0; transform: scaleX(0.6); } to { opacity: 1; transform: scaleX(1); }`

/**
 * Repère du point de dépôt pendant le glisser : trait `ink` posé entre deux lignes, là
 * où la tâche arrivera. Sans hauteur : rien ne bouge autour.
 */
const RepereDepot = () => (
  <Box aria-hidden sx={{ position: 'relative', height: 0, zIndex: 1 }}>
    <Box sx={{
      position: 'absolute', left: space[12], right: space[12], top: '-1.5px', height: '3px',
      borderRadius: radius.small, bgcolor: 'ink',
      animation: `${apparition} ${DOUX.fondu}ms ${COURBE_DOUCE} both`,
      ...sansMouvement(),
    }} />
  </Box>
)

export default RepereDepot
