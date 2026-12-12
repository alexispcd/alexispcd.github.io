import ActualiserVoile from '../ui/ActualiserVoile'
import TuileCloche from './TuileCloche'

/**
 * Tirer pour actualiser de Repas : consigne pendant le tirage, puis voile plein écran
 * avec la tuile et la cloche de l'ouverture de l'app (96 px) au centre. `etat` vient
 * de useTirerActualiser ; `sx` place la consigne.
 */
const ActualiserRepas = ({ etat, sx }) => (
  <ActualiserVoile etat={etat} sx={sx}>
    <TuileCloche />
  </ActualiserVoile>
)

export default ActualiserRepas
