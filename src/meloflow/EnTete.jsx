import AppHeader from '../components/AppHeader'
import { useAppNavigate } from '../hooks/useAppNavigate'
import { initialeDe, useCompte } from '../lib/compteCtx'
import { retourVersCairn } from '../lib/depuisCairn'

// Lu une fois au chargement : le paramètre disparaît au premier changement de page.
const versCairn = retourVersCairn('meloflow-depuis-cairn')

/**
 * Barre du haut d'une page de Meloflow, comme dans le Cairn : sans fond (boutons
 * flottants), titre en capsule centrale, chevron retour à gauche (sur un onglet,
 * chevron vers le Cairn seulement si Meloflow a été ouvert depuis le Cairn ;
 * `onBack` le remplace), trois points s'il y a des actions, puis le bouton du
 * compte du Cairn (retour d'Alexis du 18 décembre 2026 ; sauf `sansCompte`, sur la
 * page Compte). Sous l'heure, seul le flou natif d'iOS (choix d'Alexis du 19 décembre
 * 2026, partout et pour de bon). Nommée pour les transitions de page :
 * elle reste en place pendant que la page glisse. Toujours posée à côté de la Page,
 * jamais dedans : ni la cascade, ni le fondu d'arrivée, ni l'apparition d'onglet ne
 * doivent la toucher (retour d'Alexis du 19 décembre 2026). Sur les onglets, posée une
 * seule fois par la Racine, comme dans Repas : son titre glisse dans le sens de
 * l'onglet choisi (`sensTitre`, retour du 20 décembre 2026).
 */
const EnTete = ({ titre, onBack, actions, titreActions, sansCompte = false, sensTitre }) => {
  const { user } = useCompte()
  const navigate = useAppNavigate()
  return (
    <>
      <AppHeader
        titre={titre}
        titrePrincipal
        onBack={onBack ?? versCairn}
        actions={actions}
        titreActions={titreActions}
        sensTitre={sensTitre}
        compte={sansCompte ? undefined : {
          initiale: initialeDe(user),
          onClick: () => navigate('/compte', { direction: 'forward' }),
        }}
        feuilleDouce
        sx={{ position: 'fixed', top: 0, left: 0, right: 0, zIndex: 1200, pt: 'env(safe-area-inset-top, 0px)', viewTransitionName: 'app-header' }}
      />
    </>
  )
}

export default EnTete
