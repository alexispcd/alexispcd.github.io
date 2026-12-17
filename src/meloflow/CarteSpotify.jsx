import CarteSysteme from '../components/CarteSysteme'
import { DUREES } from '../lib/durees'
import BarreAttente from '../ui/BarreAttente'
import { useAction } from '../ui/useAction'
import { carteConnexion } from './connexion'
import { charger } from './magasin'
import { connecterSpotify } from './spotify'
import { ATTENTE_SX } from './styles'


/**
 * Compte Spotify pas utilisable (absent, expiré ou refusé) : la carte avec l'action
 * qui débloque. Rien quand la connexion marche.
 */
const CarteSpotify = ({ etat }) => {
  const connexion = useAction({
    attente: 'Connexion à Spotify',
    duree: DUREES.sources,
    echec: 'La connexion à Spotify n\'a pas abouti. Réessaie.',
  })
  const carte = carteConnexion(etat)
  if (!carte) return null
  return (
    <>
      <BarreAttente place="carte" {...connexion.barre} sx={ATTENTE_SX} />
      <CarteSysteme
        titre={carte.titre}
        phrase={carte.phrase}
        bouton={carte.bouton}
        onClick={() => {
          if (connexion.enCours) return
          if (carte.action === 'relire') charger()
          else connexion.lancer(connecterSpotify)
        }}
      />
    </>
  )
}

export default CarteSpotify
