import { useLocation } from 'react-router-dom'
import { useAppNavigate } from '../../hooks/useAppNavigate'
import { useAppCtx } from '../../lib/context'
import { lignesCompte } from '../../lib/compteCtx'
import Page from '../../ui/Page'
import ContenuCompte from '../../components/ContenuCompte'

const ComptePage = () => {
  const { apparence, user, access } = useAppCtx()
  const navigate = useAppNavigate()
  const location = useLocation()

  // Retour en chaîne : la sous-page revient sur Compte avec son propre retour.
  const ouvrir = (chemin) => navigate(chemin, {
    direction: 'forward',
    state: { retour: '/compte', retourEtat: location.state ?? undefined },
  })

  const lignes = lignesCompte(access, ouvrir)

  return (
    <Page>
      <ContenuCompte
        user={user}
        apparence={apparence}
        lignes={lignes}
        nomApp="Le Cairn"
        // La connexion suivante arrive sur l'Accueil, pas sur Compte. Le cache de
        // données est vidé par SIGNED_OUT (App.jsx), pas ici.
        apresDeconnexion={() => navigate('/', { replace: true, viewTransition: false })}
      />
    </Page>
  )
}

export default ComptePage
