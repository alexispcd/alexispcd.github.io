import { useLocation } from 'react-router-dom'
import { useAppNavigate } from '../hooks/useAppNavigate'
import { useCompte } from '../lib/compteCtx'
import Page from '../ui/Page'
import ContenuCompte from '../components/ContenuCompte'
import EnTete from './EnTete'

/**
 * Page Compte de Tâches, la même que celle du Cairn (sans ses lignes propres) : ouverte
 * par le bouton à l'initiale de la barre du haut ; le chevron revient à la page d'où
 * on l'a ouverte.
 */
const ComptePage = () => {
  const { user, apparence } = useCompte()
  const navigate = useAppNavigate()
  const location = useLocation()
  const retour = () => (location.key === 'default' ? navigate('/', { replace: true, direction: 'back' }) : navigate(-1))

  return (
    <Page>
      <EnTete titre="Compte" onBack={retour} sansCompte />
      <ContenuCompte
        user={user}
        apparence={apparence}
        nomApp="Tâches"
        apresDeconnexion={() => navigate('/', { replace: true, direction: 'back' })}
      />
    </Page>
  )
}

export default ComptePage
