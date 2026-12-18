import { space } from '../styles/tokens'
import Bouton from '../ui/Bouton'
import Boite from '../ui/Boite'
import Texte from '../ui/Texte'

/** Échec de lecture des titres, avec « Réessayer ». */
const EchecTitres = ({ onReessayer }) => (
  <Boite sx={{ display: 'flex', flexDirection: 'column', gap: space[12], px: space[4] }}>
    <Texte variant="secondaire" sx={{ color: 'muted' }}>Tes titres n&apos;ont pas pu être lus.</Texte>
    <Bouton variante="chip" onClick={onReessayer}>Réessayer</Bouton>
  </Boite>
)

export default EchecTitres
