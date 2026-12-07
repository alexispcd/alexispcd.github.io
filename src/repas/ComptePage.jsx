import { useLocation } from 'react-router-dom'
import { useAppNavigate } from '../hooks/useAppNavigate'
import { lignesCompte, useCompte } from '../lib/compteCtx'
import Page from '../ui/Page'
import ContenuCompte from '../components/ContenuCompte'
import EnTete from './EnTete'

/**
 * Page Compte de Repas, la même que celle du Cairn (ses lignes ouvrent les pages du Cairn) : ouverte
 * par le bouton à l'initiale de la barre du haut, sans barre d'onglets. Le chevron
 * revient à l'onglet d'où on l'a ouverte, en glissant comme dans le Cairn.
 */
const ComptePage = () => {
  const { user, apparence, access } = useCompte()
  const navigate = useAppNavigate()
  const location = useLocation()
  const retour = () => (location.key === 'default' ? navigate('/', { replace: true, direction: 'back' }) : navigate(-1))

  return (
    <>
      <EnTete titre="Compte" onBack={retour} sansCompte />
      <Page>
        <ContenuCompte
          user={user}
          apparence={apparence}
          // Pages du Cairn : Sources de données, Administration et Atelier.
          lignes={lignesCompte(access, (chemin) => window.location.assign(chemin))}
          nomApp="Repas"
          apresDeconnexion={() => navigate('/', { replace: true, direction: 'back' })}
        />
      </Page>
    </>
  )
}

export default ComptePage
