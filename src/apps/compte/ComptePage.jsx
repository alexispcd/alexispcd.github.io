import { useLocation } from 'react-router-dom'
import { useAppNavigate } from '../../hooks/useAppNavigate'
import { useAppCtx } from '../../lib/context'
import { modules, canAccess } from '../registry'
import Page from '../../ui/Page'
import ContenuCompte from '../../components/ContenuCompte'

const ComptePage = () => {
  const { apparence, user, access } = useAppCtx()
  const navigate = useAppNavigate()
  const location = useLocation()

  const admin = access?.role === 'admin'
  const training = modules.find((m) => m.id === 'training')
  const sources = Boolean(access && training && canAccess(training, access))

  // Retour en chaîne : la sous-page revient sur Compte avec son propre retour.
  const ouvrir = (chemin) => navigate(chemin, {
    direction: 'forward',
    state: { retour: '/compte', retourEtat: location.state ?? undefined },
  })

  const lignes = [
    sources && { id: 'sources', libelle: 'Sources de données', onClick: () => ouvrir('/compte/sources') },
    admin && { id: 'admin', libelle: 'Administration', onClick: () => ouvrir('/admin') },
    // Atelier : page temporaire de la refonte, retirée avec cette ligne au lot F1.
    admin && { id: 'atelier', libelle: 'Atelier', onClick: () => ouvrir('/atelier') },
  ].filter(Boolean)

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
