import { space } from '../../../../styles/tokens'
import Boite from '../../../../ui/Boite'
import Texte from '../../../../ui/Texte'

/** Titre de la question d'une étape et sa sous-ligne en secondaire. */
const EnTeteEtape = ({ titre, sousLigne }) => (
  <Boite sx={{ display: 'flex', flexDirection: 'column', gap: space[4], px: space[4] }}>
    <Texte variant="titre-section" component="h1">{titre}</Texte>
    {sousLigne && <Texte variant="secondaire" sx={{ color: 'muted' }}>{sousLigne}</Texte>}
  </Boite>
)

export default EnTeteEtape
