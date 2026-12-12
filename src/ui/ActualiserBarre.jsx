import { Box } from '@mui/material'
import { DUREES } from '../lib/durees'
import BarreAttente from './BarreAttente'
import ActualiserVoile from './ActualiserVoile'

/**
 * Tirer pour actualiser du Cairn et de Tâches : consigne pendant le tirage, puis voile
 * plein écran avec la BarreAttente `carte` de l'app au centre (« Actualisation »),
 * gardé jusqu'à la fin de la barre. `etat` vient de useTirerActualiser ; `sx` place
 * la consigne.
 */
const ActualiserBarre = ({ etat, sx }) => (
  <ActualiserVoile etat={etat} sx={sx} attendreFin>
    {(attente) => (
      <Box sx={{ width: '240px' }}>
        <BarreAttente place="carte" phrase="Actualisation" duree={DUREES.chargementPage} {...attente} />
      </Box>
    )}
  </ActualiserVoile>
)

export default ActualiserBarre
