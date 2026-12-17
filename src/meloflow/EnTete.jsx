import AppHeader from '../components/AppHeader'
import { retourVersCairn } from '../lib/depuisCairn'

// Lu une fois au chargement : le paramètre disparaît au premier changement de page.
const versCairn = retourVersCairn('meloflow-depuis-cairn')

/**
 * Barre du haut d'une page de Meloflow (sans FlouHaut : le flou sous l'heure est
 * celui d'iOS, comme sur l'accueil du Cairn, choix d'Alexis du 17 décembre 2026),
 * comme dans le Cairn : sans fond (boutons flottants), titre en capsule centrale,
 * chevron retour à gauche (sur un onglet, chevron vers le Cairn seulement si
 * Meloflow a été ouvert depuis le Cairn ; `onBack` le remplace), trois points s'il
 * y a des actions. Pas de bouton du compte (onglets, choix d'Alexis du 17 décembre
 * 2026) : la page Compte s'ouvre depuis l'onglet Réglages. Nommée pour les
 * transitions de page : elle reste en place pendant que la page glisse.
 */
const EnTete = ({ titre, onBack, actions, titreActions }) => (
  <AppHeader
    titre={titre}
    onBack={onBack ?? versCairn}
    actions={actions}
    titreActions={titreActions}
    feuilleDouce
    sx={{ position: 'fixed', top: 0, left: 0, right: 0, zIndex: 1200, pt: 'env(safe-area-inset-top, 0px)', viewTransitionName: 'app-header' }}
  />
)

export default EnTete
