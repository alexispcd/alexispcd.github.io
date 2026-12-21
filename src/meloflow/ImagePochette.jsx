import Boite from '../ui/Boite'
import { estChargee, noterChargee } from './images'

/**
 * Image de pochette de Meloflow. Déjà chargée une fois : demandée tout de suite, sans
 * attendre le défilement (sinon, au changement d'onglet, on la voyait revenir ; retour
 * d'Alexis du 20 décembre 2026). Décodage hors du fil principal : un décodage forcé
 * bloquait le début des animations (21 décembre). Sinon, chargée au défilement.
 */
const ImagePochette = ({ src, sx }) => {
  const prete = estChargee(src)
  return (
    <Boite
      component="img"
      src={src}
      alt=""
      loading={prete ? 'eager' : 'lazy'}
      decoding="async"
      onLoad={() => noterChargee(src)}
      sx={sx}
    />
  )
}

export default ImagePochette
