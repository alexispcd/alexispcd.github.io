import { space } from '../styles/tokens'
import Carte from '../ui/Carte'
import Bouton from '../ui/Bouton'
import Boite from '../ui/Boite'
import Texte from '../ui/Texte'

// Carte d'un écran système (droits, page introuvable, erreur, nouvelle version) :
// titre et phrase, puis une seule action. `principal` : elle est seule à l'écran, son titre
// est le h1 (EcranSysteme).
const CarteSysteme = ({ titre, phrase, bouton, onClick, principal = false }) => (
  <Carte sx={{ gap: space[14] }}>
    <Boite sx={{ display: 'flex', flexDirection: 'column', gap: space[4], pt: space[4], px: space[4] }}>
      <Texte variant="titre-barre" component={principal ? 'h1' : 'h2'} sx={{ fontWeight: 700 }}>{titre}</Texte>
      <Texte variant="secondaire" sx={{ color: 'muted' }}>{phrase}</Texte>
    </Boite>
    <Bouton pleineLargeur onClick={onClick}>{bouton}</Bouton>
  </Carte>
)

export default CarteSysteme
