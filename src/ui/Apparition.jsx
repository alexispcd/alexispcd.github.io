import { useState } from 'react'
import { DURATION, EASE } from '../styles/motion'
import { useReduireAnimations } from './useReduireAnimations'
import Boite from './Boite'
import Repli from './Repli'

/**
 * Texte ou bloc qui apparaît et disparaît sans faire sauter la mise en page : la
 * hauteur s'ouvre et le contenu arrive en fondu (220 ms), puis l'inverse (180 ms).
 * Pendant la fermeture, le dernier contenu affiché reste visible jusqu'à la fin.
 * Rien de tout cela avec « Réduire les animations ».
 * - ouvert : visible ou non ; children : le contenu (peut devenir null une fois fermé).
 * - sx : posé sur le contenu (marges internes : un écart de flex resterait visible
 *   même replié, mettre l'écart ici plutôt que dans le gap du parent).
 */
const Apparition = ({ ouvert, children, sx }) => {
  const reduire = useReduireAnimations()
  // Dernier contenu montré, gardé pendant la fermeture (ajusté au rendu, pas dans un effet).
  const [garde, setGarde] = useState(children)
  if (ouvert && children !== garde) setGarde(children)

  return (
    <Repli
      ouvert={ouvert}
      timeout={reduire ? 0 : { enter: DURATION.open, exit: DURATION.close }}
      easing={EASE}
      fondu
    >
      <Boite sx={sx}>{ouvert ? children : garde}</Boite>
    </Repli>
  )
}

export default Apparition
