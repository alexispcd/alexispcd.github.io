import { radius } from '../styles/tokens'
import Boite from '../ui/Boite'

/** Pochette d'album (ronde pour un artiste), ou un carré vide. */
const Pochette = ({ image, rond = false, taille = 40, rayon }) => (
  <Boite sx={{
    width: `${taille}px`, height: `${taille}px`, flexShrink: 0, overflow: 'hidden',
    borderRadius: rond ? radius.pill : rayon ?? radius.small, bgcolor: 'chip',
  }}>
    {image && <Boite component="img" src={image} alt="" loading="lazy" sx={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />}
  </Boite>
)

export default Pochette
