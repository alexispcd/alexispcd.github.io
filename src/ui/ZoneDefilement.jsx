import { useState } from 'react'
import { Box } from '@mui/material'
import { keyframes } from '@emotion/react'
import { DURATION, EASE } from '../styles/motion'
import { sansMouvement } from './appui'
import { consommerFinChargement } from './finChargement'

const fondu = keyframes`from { opacity: 0; } to { opacity: 1; }`

/**
 * Conteneur qui défile d'une page, rebond gardé dedans, en colonne. Monté juste après
 * une BarreAttente `page`, il arrive en fondu (150 ms) : la marque est lue une seule
 * fois, au montage (finChargement.js). Utilisé par Page et par les pages qui gardent
 * leur propre structure (séance et réglages Renfo, Historique, PageRessenti).
 * - ref : la zone qui défile (tirer pour actualiser, position de défilement).
 */
const ZoneDefilement = ({ ref, sx, children, ...props }) => {
  // Lu une seule fois, au montage.
  const [apresChargement] = useState(consommerFinChargement)
  return (
    <Box
      ref={ref}
      {...props}
      sx={{
        height: '100%', overflowY: 'auto', overscrollBehavior: 'contain', display: 'flex', flexDirection: 'column',
        animation: apresChargement ? `${fondu} ${DURATION.fade}ms ${EASE}` : undefined,
        ...sansMouvement(),
        ...sx,
      }}
    >
      {children}
    </Box>
  )
}

export default ZoneDefilement
