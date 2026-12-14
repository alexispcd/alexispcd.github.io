import { space } from '../../../styles/tokens'
import Page from '../../../ui/Page'
import Carte from '../../../ui/Carte'
import Bouton from '../../../ui/Bouton'
import BarreAttente from '../../../ui/BarreAttente'
import Boite from '../../../ui/Boite'
import Texte from '../../../ui/Texte'

/**
 * Génération échouée, sur la page du plan (lot T3) : « La génération a échoué », le
 * message lisible écrit par generate-plan, « Supprimer » (chip) et « Réessayer » (ink).
 * - message : texte affiché sous le titre.
 * - action : le useAction en cours (relance ou suppression) ; sa barre remplace les boutons.
 */
const CarteEchecGeneration = ({ message, onSupprimer, onReessayer, action }) => (
  <Page>
    <Carte sx={{ gap: space[14] }}>
      <Boite sx={{ display: 'flex', flexDirection: 'column', gap: space[4], pt: space[4], px: space[4] }}>
        <Texte variant="titre-barre" component="h1" sx={{ fontWeight: 700 }}>La génération a échoué</Texte>
        <Texte variant="secondaire" sx={{ color: 'muted' }}>{message}</Texte>
      </Boite>
      {action?.barre.visible
        ? <BarreAttente place="barre" {...action.barre} />
        : (
          <Boite sx={{ display: 'flex', gap: space[8] }}>
            <Bouton variante="chip" onClick={onSupprimer} sx={{ flex: 1, minWidth: 0 }}>Supprimer</Bouton>
            <Bouton variante="ink" onClick={onReessayer} sx={{ flex: 2, minWidth: 0 }}>Réessayer</Bouton>
          </Boite>
        )}
    </Carte>
  </Page>
)

export default CarteEchecGeneration
