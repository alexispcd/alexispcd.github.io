import Boite from '../ui/Boite'
import { estChargee, noterChargee } from './images'

/**
 * Image de pochette de Meloflow. Déjà chargée une fois : affichée tout de suite,
 * décodée avant le premier rendu (sinon, au changement d'onglet, on la voyait
 * revenir ; retour d'Alexis du 20 décembre 2026). Sinon, chargée au défilement.
 */
const ImagePochette = ({ src, sx }) => {
  const prete = estChargee(src)
  return (
    <Boite
      component="img"
      src={src}
      alt=""
      loading={prete ? 'eager' : 'lazy'}
      decoding={prete ? 'sync' : 'async'}
      onLoad={() => noterChargee(src)}
      sx={sx}
    />
  )
}

export default ImagePochette
