// Hauteur de l'app installée sur iPhone (config C, black-translucent), reprise de Pepettes.
//
// En app installée bord à bord, 100dvh et innerHeight s'arrêtent avant le bas de l'écran
// (la hauteur de la barre d'état manque) : iOS peint en noir la bande restante. La hauteur
// de l'écran (screen) couvre tout. Hors app installée, rien n'est posé : 100dvh suffit.

/** Hauteur en px de l'app installée, ou null hors app installée. Pur. */
export const hauteurApp = ({ standalone, innerWidth, innerHeight, screenWidth, screenHeight }) => {
  if (!standalone) return null
  const portrait = innerHeight >= innerWidth
  return portrait ? Math.max(screenHeight, screenWidth) : Math.min(screenHeight, screenWidth)
}

const poser = () => {
  const h = hauteurApp({
    standalone: window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true,
    innerWidth: window.innerWidth,
    innerHeight: window.innerHeight,
    screenWidth: window.screen.width,
    screenHeight: window.screen.height,
  })
  const racine = document.documentElement.style
  if (h === null) racine.removeProperty('--appH')
  else racine.setProperty('--appH', `${h}px`)
}

/** Pose --appH sur <html> tout de suite, puis à chaque redimensionnement ou rotation. */
export const suivreHauteurEcran = () => {
  poser()
  window.addEventListener('resize', poser)
  window.addEventListener('orientationchange', poser)
}

/** Hauteur d'un conteneur plein écran : celle de l'app installée, sinon 100dvh. */
export const HAUTEUR_ECRAN = 'var(--appH, 100dvh)'
