import Boite from './Boite'

/**
 * Bande floue fixe en haut de l'écran, sur la seule zone de la barre d'état de l'iPhone
 * (inset haut), jamais sous les boutons de la barre (choix d'Alexis du 15 décembre
 * 2026, précisé le 16) : le contenu qui passe sous l'heure est flou et assombri, sur
 * toutes les pages qui ont la barre (Cairn, Tâches, Repas ; pas Meloflow, qui garde le flou d'iOS).
 * iOS 26 ajoutait déjà un flou sous l'heure, mais selon des règles internes à WebKit,
 * présent sur certaines pages et absent sur d'autres ; celui-ci est le même partout.
 * Posée à côté de la barre, jamais dedans : la barre porte un view-transition-name, et
 * un backdrop-filter n'y flouterait qu'elle-même. Fixe pendant les transitions de page.
 * Le bas s'adoucit sur 8 px pour ne pas tracer de ligne.
 */
const FlouHaut = () => (
  <Boite
    aria-hidden
    sx={{
      position: 'fixed', top: 0, left: 0, right: 0, zIndex: 1199,
      height: 'env(safe-area-inset-top, 0px)',
      pointerEvents: 'none',
      bgcolor: 'color-mix(in srgb, var(--bg) 55%, transparent)',
      backdropFilter: 'blur(14px)',
      WebkitBackdropFilter: 'blur(14px)',
      maskImage: 'linear-gradient(to bottom, #000 calc(100% - 8px), transparent)',
      WebkitMaskImage: 'linear-gradient(to bottom, #000 calc(100% - 8px), transparent)',
      viewTransitionName: 'flou-haut',
    }}
  />
)

export default FlouHaut
