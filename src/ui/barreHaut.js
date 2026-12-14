// Barre du haut des pages de module (lot « header C », 14 décembre 2026) : pas de
// fond, des boutons flottants de 44 px posés à 16 px sous l'inset haut de l'iPhone,
// hors de la bande qu'iOS floute sous l'heure en black-translucent. Dans un fichier à
// part pour que FeuilleFlottante la lise sans importer AppHeader, qui l'importe lui-même.

// Écart entre l'inset haut et les boutons.
export const MARGE_BARRE_HAUT = 16
// Hauteur de la barre sous l'inset haut, en px : écart plus boutons de 44 px.
export const HAUTEUR_BARRE_HAUT = MARGE_BARRE_HAUT + 44
// Bas de la barre, depuis le haut de l'écran : le contenu des pages commence dessous
// mais défile jusqu'en haut, sous les boutons et sous l'heure.
export const HAUT_BARRE = `calc(env(safe-area-inset-top, 0px) + ${HAUTEUR_BARRE_HAUT}px)`
