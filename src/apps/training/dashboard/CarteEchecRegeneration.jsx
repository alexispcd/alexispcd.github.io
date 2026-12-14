import { space } from '../../../styles/tokens'
import Carte from '../../../ui/Carte'
import Bouton from '../../../ui/Bouton'
import BarreAttente from '../../../ui/BarreAttente'
import Boite from '../../../ui/Boite'
import Texte from '../../../ui/Texte'

/**
 * Régénération échouée (lot T4), en tête du dashboard : les semaines déjà prêtes
 * restent visibles dessous. « La régénération a échoué », le message lisible écrit par
 * regenerate-plan et « Réessayer » (reprise au premier bloc manquant), sans Supprimer.
 * - action : le useAction de la reprise ; sa barre remplace le bouton.
 */
const CarteEchecRegeneration = ({ message, onReessayer, action, sx }) => (
  <Carte sx={{ gap: space[14], ...sx }}>
    <Boite sx={{ display: 'flex', flexDirection: 'column', gap: space[4], pt: space[4], px: space[4] }}>
      <Texte variant="titre-barre" component="h2" sx={{ fontWeight: 700 }}>La régénération a échoué</Texte>
      <Texte variant="secondaire" sx={{ color: 'muted' }}>{message}</Texte>
    </Boite>
    {action?.barre.visible
      ? <BarreAttente place="barre" {...action.barre} />
      : <Bouton variante="ink" onClick={onReessayer} sx={{ width: '100%' }}>Réessayer</Bouton>}
  </Carte>
)

export default CarteEchecRegeneration
