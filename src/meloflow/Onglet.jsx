import { HAUT_BARRE } from '../components/AppHeader'
import CarteSysteme from '../components/CarteSysteme'
import { DUREES } from '../lib/durees'
import Page from '../ui/Page'
import BarreAttente from '../ui/BarreAttente'
import { useEspaceBarre } from '../ui/useBarre'
import { useFinAttente } from '../ui/useFinAttente'
import { usePositionDefilement } from '../ui/usePositionDefilement'
import Boite from '../ui/Boite'
import { useActionsOnglet } from '../ui/actionsOnglet'
import { charger, useMagasin } from './magasin'

/**
 * Page d'un onglet de Meloflow (la barre du haut est celle de la Racine) : barre de
 * chargement tant que
 * l'état partagé n'est pas lu, carte d'échec, sinon `children(etat)` avec la place
 * de la barre d'onglets gardée en bas. Arrivée par la barre d'onglets : la page
 * arrive sans fondu, comme dans Repas (retour d'Alexis du 21 décembre 2026 : le fondu
 * de la page en même temps que le titre de la barre saccadait). Position de défilement
 * gardée au retour d'une sous-page (`pret` : vrai une fois le contenu là).
 */
const Onglet = ({ titre, actions, pret = true, children }) => {
  const etat = useMagasin()
  const attente = useFinAttente(etat.status === 'loading')
  const espace = useEspaceBarre()
  // La barre du haut est posée par la Racine : l'onglet lui passe ses trois points.
  useActionsOnglet(etat.status === 'ready' ? actions : undefined)
  const brancherPosition = usePositionDefilement(`meloflow-defilement-${titre}`, etat.status === 'ready' && !attente.visible && pret)

  if (attente.visible) {
    return (
      <Boite sx={{ height: '100%', pt: HAUT_BARRE }}>
        <BarreAttente place="page" duree={DUREES.sources} {...attente} />
      </Boite>
    )
  }

  return (
    <Page sx={{ pb: espace }} refZone={brancherPosition}>
      {etat.status === 'error' ? (
        <CarteSysteme
          titre="Impossible de charger ta connexion Spotify"
          phrase="Les données n'ont pas pu être chargées."
          bouton="Réessayer"
          onClick={charger}
        />
      ) : children(etat)}
    </Page>
  )
}

export default Onglet
