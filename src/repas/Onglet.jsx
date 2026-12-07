import Page from '../ui/Page'
import EnTete from './EnTete'
import { useEspaceBarre } from './useBarre'

/**
 * Page d'un onglet : barre du haut, contenu qui défile, place gardée pour la barre
 * d'onglets (et `bas` px de plus pour un bouton flottant au-dessus d'elle).
 */
const Onglet = ({ titre, actions, titreActions, bas = 0, children }) => {
  const espace = useEspaceBarre()
  return (
    <>
      <EnTete titre={titre} actions={actions} titreActions={titreActions} />
      <Page sx={{ pb: bas ? `calc(${espace} + ${bas}px)` : espace }}>{children}</Page>
    </>
  )
}

export default Onglet
