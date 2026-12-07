import { Box } from '@mui/material'
import AppHeader, { HEADER_HEIGHT } from '../components/AppHeader'
import { useAppNavigate } from '../hooks/useAppNavigate'
import { initialeDe, useCompte } from '../lib/compteCtx'
import { ouvertDepuisCairn } from './ecran'

const stockage = () => {
  try {
    return window.sessionStorage
  } catch {
    return { getItem: () => null, setItem: () => {} }
  }
}

// Lu une fois au chargement : le paramètre disparaît dès qu'on change d'onglet.
const depuisCairn = ouvertDepuisCairn(window.location.search, stockage())

/**
 * Barre du haut d'une page de Repas, comme dans le Cairn : fond plein bg derrière,
 * titre à gauche, bouton à l'initiale du compte à droite (sauf `sansCompte`, sur la
 * page Compte). Sur un onglet, le chevron de retour vers le Cairn n'apparaît que si
 * Repas a été ouvert depuis le Cairn ; `onBack` le remplace (page Compte). Nommée pour
 * les transitions de page : elle reste en place pendant que la page glisse.
 */
const EnTete = ({ titre, actions, titreActions, onBack, sansCompte = false }) => {
  const { user } = useCompte()
  const navigate = useAppNavigate()
  const retour = onBack ?? (depuisCairn ? () => window.location.assign('/') : undefined)

  return (
    <>
      <Box sx={{
        position: 'fixed', top: 0, left: 0, right: 0, zIndex: 1100, pointerEvents: 'none',
        height: `calc(env(safe-area-inset-top, 0px) + ${HEADER_HEIGHT}px)`,
        bgcolor: 'background.default', viewTransitionName: 'app-header-fade',
      }} />
      <AppHeader
        titre={titre}
        onBack={retour}
        actions={actions}
        titreActions={titreActions}
        compte={sansCompte ? undefined : { initiale: initialeDe(user), onClick: () => navigate('/compte', { direction: 'forward' }) }}
        feuilleDouce
        sx={{ position: 'fixed', top: 0, left: 0, right: 0, zIndex: 1200, pt: 'env(safe-area-inset-top, 0px)', viewTransitionName: 'app-header' }}
      />
    </>
  )
}

export default EnTete
