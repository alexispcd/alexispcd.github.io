import { space } from '../styles/tokens'
import CarteSysteme from './CarteSysteme'
import { HAUTEUR_ECRAN } from '../lib/hauteurEcran'
import Boite from '../ui/Boite'

// Écran système plein écran : la CarteSysteme centrée, comme la connexion.
const EcranSysteme = (props) => (
  <Boite sx={{
    height: HAUTEUR_ECRAN,
    bgcolor: 'background.default',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
    px: space[16],
    pb: '60px',
    boxSizing: 'border-box',
  }}>
    <CarteSysteme {...props} principal />
  </Boite>
)

export default EcranSysteme
