import { useEffect } from 'react'

/**
 * Suit la hauteur du clavier d'iOS (visualViewport) et la pose en `--clavier` sur
 * <html> : les feuilles (FeuilleFlottante) remontent au-dessus de lui.
 */
export const useClavier = () => {
  useEffect(() => {
    const vue = window.visualViewport
    if (!vue) return undefined
    const racine = document.documentElement
    const suivre = () => {
      const hauteur = Math.max(0, Math.round(window.innerHeight - vue.height - vue.offsetTop))
      racine.style.setProperty('--clavier', `${hauteur}px`)
    }
    suivre()
    vue.addEventListener('resize', suivre)
    vue.addEventListener('scroll', suivre)
    return () => {
      vue.removeEventListener('resize', suivre)
      vue.removeEventListener('scroll', suivre)
      racine.style.removeProperty('--clavier')
    }
  }, [])
}
