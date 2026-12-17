import { HAUT_BARRE } from '../components/AppHeader'
import CarteSysteme from '../components/CarteSysteme'
import { DUREES } from '../lib/durees'
import Page from '../ui/Page'
import BarreAttente from '../ui/BarreAttente'
import { useEspaceBarre } from '../ui/useBarre'
import { useFinAttente } from '../ui/useFinAttente'
import Boite from '../ui/Boite'
import EnTete from './EnTete'
import { charger, useMagasin } from './magasin'

/**
 * Page d'un onglet de Meloflow : barre du haut (sans bouton du compte, la page
 * Compte s'ouvre depuis Réglages), barre de chargement tant que l'état partagé
 * n'est pas lu, carte d'échec, sinon `children(etat)` avec la place de la barre
 * d'onglets gardée en bas.
 */
const Onglet = ({ titre, actions, children }) => {
  const etat = useMagasin()
  const attente = useFinAttente(etat.status === 'loading')
  const espace = useEspaceBarre()

  if (attente.visible) {
    return (
      <>
        <EnTete titre={titre} />
        <Boite sx={{ height: '100%', pt: HAUT_BARRE }}>
          <BarreAttente place="page" duree={DUREES.sources} {...attente} />
        </Boite>
      </>
    )
  }

  return (
    <Page sx={{ pb: espace }}>
      <EnTete titre={titre} actions={etat.status === 'ready' ? actions : undefined} />
      {etat.status === 'error' ? (
        <CarteSysteme
          titre="Ta connexion Spotify n'a pas pu être lue"
          phrase="Vérifie ta connexion, puis réessaie."
          bouton="Réessayer"
          onClick={charger}
        />
      ) : children(etat)}
    </Page>
  )
}

export default Onglet
