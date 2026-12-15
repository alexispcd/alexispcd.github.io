import AppHeader from '../components/AppHeader'
import FlouHaut from '../ui/FlouHaut'
import { useAppNavigate } from '../hooks/useAppNavigate'
import { initialeDe, useCompte } from '../lib/compteCtx'
import { retourVersCairn } from '../lib/depuisCairn'

// Lu une fois au chargement : le paramètre disparaît dès qu'on change d'onglet.
const versCairn = retourVersCairn('repas-depuis-cairn')

/**
 * Barre du haut d'une page de Repas, comme dans le Cairn : sans fond (boutons flottants), titre en capsule centrale,
 * bouton à l'initiale du compte à droite (sauf `sansCompte`, sur la
 * page Compte). Sur un onglet, le chevron de retour vers le Cairn n'apparaît que si
 * Repas a été ouvert depuis le Cairn ; `onBack` le remplace (page Compte). Nommée pour
 * les transitions de page : elle reste en place pendant que la page glisse. Sur les
 * onglets, posée une seule fois par la Racine (`sensTitre` : sens du changement).
 */
const EnTete = ({ titre, actions, titreActions, onBack, sansCompte = false, sensTitre }) => {
  const { user } = useCompte()
  const navigate = useAppNavigate()
  const retour = onBack ?? versCairn

  return (
    <>
    <FlouHaut />
    <AppHeader
      titre={titre}
      onBack={retour}
      actions={actions}
      titreActions={titreActions}
      sensTitre={sensTitre}
      compte={sansCompte ? undefined : { initiale: initialeDe(user), onClick: () => navigate('/compte', { direction: 'forward' }) }}
      feuilleDouce
      sx={{ position: 'fixed', top: 0, left: 0, right: 0, zIndex: 1200, pt: 'env(safe-area-inset-top, 0px)', viewTransitionName: 'app-header' }}
    />
    </>
  )
}

export default EnTete
