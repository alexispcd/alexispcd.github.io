import { useLocation, useNavigate } from 'react-router-dom'
import { useCompte } from '../lib/compteCtx'
import Page from '../ui/Page'
import ContenuCompte from '../components/ContenuCompte'
import EnTete from './EnTete'

/**
 * Page Compte de Repas, la même que celle du Cairn (sans ses lignes propres) : ouverte
 * par le bouton à l'initiale de la barre du haut, sans barre d'onglets. Le chevron
 * revient à l'onglet d'où on l'a ouverte.
 */
const ComptePage = () => {
  const { user, apparence } = useCompte()
  const navigate = useNavigate()
  const location = useLocation()
  const retour = () => (location.key === 'default' ? navigate('/', { replace: true }) : navigate(-1))

  return (
    <>
      <EnTete titre="Compte" onBack={retour} sansCompte />
      <Page>
        <ContenuCompte
          user={user}
          apparence={apparence}
          nomApp="Repas"
          apresDeconnexion={() => navigate('/', { replace: true })}
        />
      </Page>
    </>
  )
}

export default ComptePage
