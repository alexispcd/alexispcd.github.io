// Styles d'appui et de focus partagés par les composants de src/ui.
// Le calque d'un objet touchable en entier (8 % de la couleur du texte) est déjà posé
// par Appuyable sur tout objet touchable (src/ui/Appuyable.jsx).
import { border, opacity } from '../styles/tokens'

/**
 * Appui d'une ligne (liste, LigneSaisie, LigneModule, lignes d'une feuille) : calque
 * ink à 4 % sur toute la largeur, sans changement de taille, même avec le réglage
 * « Agrandit ». Remplace le calque d'Appuyable ; les durées (150 ms, 300 ms) et
 * la réduction des animations restent celles d'Appuyable.
 */
export const appuiLigne = {
  '&::after': { backgroundColor: 'var(--ink)' },
  '&:active::after': { opacity: opacity.ligne },
  '&:active': { transform: 'none' },
}

/**
 * Zone à toucher plus grande que le dessin (44 px au moins), sans rien changer à
 * l'écran : `marges` en CSS, ce qui dépasse en haut, à droite, en bas et à gauche
 * (« 6px 0 »). À poser sur un Appuyable, hors de tout parent qui coupe ce qui dépasse.
 */
export const zoneElargie = (marges) => ({
  '&::before': {
    content: '""',
    position: 'absolute',
    inset: marges.split(' ').map((m) => (m === '0' ? m : `-${m}`)).join(' '),
  },
})

/** Focus clavier visible : contour 2 px ink, décalé de 2 px. */
export const focusContour = {
  '&:focus-visible': {
    outline: `${border.contour} solid var(--ink)`,
    outlineOffset: '2px',
  },
}

/** Focus clavier d'une ligne pleine largeur : contour à l'intérieur, la carte coupe le reste. */
export const focusContourInterieur = {
  '&:focus-visible': {
    outline: `${border.contour} solid var(--ink)`,
    outlineOffset: `-${border.contour}`,
  },
}

/** Aucune transition quand l'iPhone demande de réduire les animations. */
export const sansMouvement = (selecteurs = '&') => ({
  '@media (prefers-reduced-motion: reduce)': {
    [selecteurs]: { transition: 'none', animation: 'none' },
  },
})
