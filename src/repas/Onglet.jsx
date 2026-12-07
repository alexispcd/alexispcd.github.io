import Page from '../ui/Page'
import EnTete from './EnTete'
import { useEspaceBarre } from './useBarre'

/** Page d'un onglet : barre du haut, contenu qui défile, place gardée pour la barre d'onglets. */
const Onglet = ({ titre, actions, titreActions, children }) => {
  const espace = useEspaceBarre()
  return (
    <>
      <EnTete titre={titre} actions={actions} titreActions={titreActions} />
      <Page sx={{ pb: espace }}>{children}</Page>
    </>
  )
}

export default Onglet
