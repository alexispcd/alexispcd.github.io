import { border, space } from '../../../styles/tokens'
import Carte from '../../../ui/Carte'
import Boite from '../../../ui/Boite'
import Texte from '../../../ui/Texte'

/** Carte de préparation ou d'échec d'une séance : intensité, titre, filet, puis l'état (children). */
const CarteEtat = ({ resume, titre, children }) => (
  <Carte sx={{ gap: space[12] }}>
    <Texte variant="secondaire" sx={{ color: 'muted', fontVariantNumeric: 'tabular-nums' }}>{resume}</Texte>
    <Texte variant="titre-section" component="p">{titre}</Texte>
    <Boite sx={{ borderTop: `${border.filet} solid`, borderColor: 'line', display: 'flex', flexDirection: 'column', gap: space[2], pt: space[12] }}>
      {children}
    </Boite>
  </Carte>
)

export default CarteEtat
