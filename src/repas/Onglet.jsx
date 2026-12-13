import Page from '../ui/Page'
import EnTete from './EnTete'
import { useEspaceBarre } from '../ui/useBarre'
import ActualiserRepas from './ActualiserRepas'
import { actualiser } from './magasin'

/**
 * Page d'un onglet : barre du haut, contenu qui défile, place gardée pour la barre
 * d'onglets (et `bas` px de plus pour un bouton flottant au-dessus d'elle). Tirer la
 * page vers le bas relit les données du foyer, avec la petite tuile cloche
 * (`hautActualiser` : sa place, sous la barre du haut par défaut).
 */
const Onglet = ({ titre, actions, titreActions, bas = 0, hautActualiser, children }) => {
  const espace = useEspaceBarre()
  return (
    <>
      <EnTete titre={titre} actions={actions} titreActions={titreActions} />
      <Page
        sx={{ pb: bas ? `calc(${espace} + ${bas}px)` : espace }}
        onActualiser={actualiser}
        Indicateur={ActualiserRepas}
        hautActualiser={hautActualiser}
      >
        {children}
      </Page>
    </>
  )
}

export default Onglet
