import Page from '../ui/Page'
import { useActionsOnglet } from '../ui/actionsOnglet'
import { useEspaceBarre } from '../ui/useBarre'
import ActualiserRepas from './ActualiserRepas'
import { actualiser } from './magasin'

/**
 * Page d'un onglet : contenu qui défile (la barre du haut est posée par la Racine,
 * l'onglet lui passe ses `actions`), place gardée pour la barre
 * d'onglets (et `bas` px de plus pour un bouton flottant au-dessus d'elle). Tirer la
 * page vers le bas relit les données du foyer, avec la petite tuile cloche
 * (`hautActualiser` : sa place, sous la barre du haut par défaut).
 */
const Onglet = ({ actions, bas = 0, hautActualiser, children }) => {
  const espace = useEspaceBarre()
  useActionsOnglet(actions)
  return (
    <Page
        sx={{ pb: bas ? `calc(${espace} + ${bas}px)` : espace }}
        onActualiser={actualiser}
        Indicateur={ActualiserRepas}
        hautActualiser={hautActualiser}
      >
        {children}
    </Page>
  )
}

export default Onglet
