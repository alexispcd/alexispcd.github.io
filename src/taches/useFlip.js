import { useLayoutEffect, useRef } from 'react'
import { DURATION, EASE } from '../styles/motion'

const REDUIRE = '(prefers-reduced-motion: reduce)'

/**
 * Lignes qui glissent à leur nouvelle place quand la liste change (technique FLIP) :
 * avant chaque peinture, chaque élément `[data-flip="<id>"]` du conteneur est comparé
 * à sa position précédente, puis ramené en douceur de l'ancienne à la nouvelle
 * (220 ms, courbe du Design System). Une ligne nouvelle apparaît en fondu, sauf au
 * premier affichage. Positions prises dans le contenu du conteneur, défilement
 * compris. Rien avec « Réduire les animations ».
 * - cle : valeur qui change quand la liste change (le tableau des tâches).
 */
export const useFlip = (conteneurRef, cle) => {
  const positions = useRef(null)

  useLayoutEffect(() => {
    const conteneur = conteneurRef.current
    if (!conteneur) return
    const haut = conteneur.getBoundingClientRect().top - conteneur.scrollTop
    const avant = positions.current
    const reduire = window.matchMedia?.(REDUIRE).matches
    const apres = new Map()
    for (const el of conteneur.querySelectorAll('[data-flip]')) {
      const id = el.dataset.flip
      const top = el.getBoundingClientRect().top - haut
      apres.set(id, top)
      if (!avant || reduire || typeof el.animate !== 'function') continue
      if (!avant.has(id)) {
        el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: DURATION.open, easing: EASE })
        continue
      }
      const ecart = avant.get(id) - top
      if (Math.abs(ecart) > 1) {
        el.animate(
          [{ transform: `translateY(${ecart}px)` }, { transform: 'translateY(0)' }],
          { duration: DURATION.open, easing: EASE },
        )
      }
    }
    positions.current = apres
  }, [conteneurRef, cle])
}
