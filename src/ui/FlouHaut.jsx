import { HAUT_BARRE } from './barreHaut'
import Boite from './Boite'

/**
 * Bande floue fixe en haut de l'écran, de l'heure jusqu'au bas des boutons de la barre
 * du haut (choix d'Alexis du 15 décembre 2026) : le contenu qui défile dessous passe
 * flou et assombri, sur toutes les pages qui ont la barre (Cairn, Tâches, Repas).
 * iOS 26 ajoutait déjà un flou sous l'heure, mais selon des règles internes à WebKit,
 * présent sur certaines pages et absent sur d'autres ; celui-ci est le même partout.
 * Posée à côté de la barre, jamais dedans : la barre porte un view-transition-name, et
 * un backdrop-filter n'y flouterait qu'elle-même. Fixe pendant les transitions de page.
 * Le bas s'adoucit sur 16 px pour ne pas tracer de ligne.
 */
const FlouHaut = () => (
  <Boite
    aria-hidden
    sx={{
      position: 'fixed', top: 0, left: 0, right: 0, zIndex: 1199,
      height: `calc(${HAUT_BARRE} + 8px)`,
      pointerEvents: 'none',
      bgcolor: 'color-mix(in srgb, var(--bg) 55%, transparent)',
      backdropFilter: 'blur(14px)',
      WebkitBackdropFilter: 'blur(14px)',
      maskImage: 'linear-gradient(to bottom, #000 calc(100% - 16px), transparent)',
      WebkitMaskImage: 'linear-gradient(to bottom, #000 calc(100% - 16px), transparent)',
      viewTransitionName: 'flou-haut',
    }}
  />
)

export default FlouHaut
