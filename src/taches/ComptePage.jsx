import { useLocation } from 'react-router-dom'
import { useAppNavigate } from '../hooks/useAppNavigate'
import { revenir } from '../lib/retour'
import { lignesCompte, useCompte } from '../lib/compteCtx'
import Page from '../ui/Page'
import ContenuCompte from '../components/ContenuCompte'
import EnTete from './EnTete'

/**
 * Page Compte de Tâches, la même que celle du Cairn (ses lignes ouvrent les pages du Cairn) : ouverte
 * par le bouton à l'initiale de la barre du haut ; le chevron revient à la page d'où
 * on l'a ouverte.
 */
const ComptePage = () => {
  const { user, apparence, access } = useCompte()
  const navigate = useAppNavigate()
  const location = useLocation()
  const retour = () => revenir(navigate, location, '/')

  return (
    <>
      <EnTete titre="Compte" onBack={retour} sansCompte />
      <Page>
        <ContenuCompte
          user={user}
          apparence={apparence}
          // Pages du Cairn : Sources de données et Administration.
          lignes={lignesCompte(access, (chemin) => window.location.assign(chemin))}
          nomApp="Tâches"
          apresDeconnexion={() => navigate('/', { replace: true, direction: 'back' })}
        />
      </Page>
    </>
  )
}

export default ComptePage
