import { useEffect, useRef } from 'react'

const DELAI = 450
const TOLERANCE = 8

/**
 * Appui long sur une ligne qui garde son toucher court (cocher un article) :
 * 450 ms sans bouger de plus de 8 px appellent `onLong`, et le clic qui suit est
 * annulé. Clic droit (ordinateur) et menu contextuel d'Android aussi.
 * Renvoie les écouteurs à poser sur la ligne et `garde(fn)` pour son onClick.
 */
export const useAppuiLong = (onLong) => {
  const minuteur = useRef(null)
  const depart = useRef(null)
  const declenche = useRef(false)

  const annuler = () => {
    clearTimeout(minuteur.current)
    minuteur.current = null
  }
  useEffect(() => annuler, [])

  const ecouteurs = {
    onTouchStart: (e) => {
      const t = e.touches[0]
      depart.current = { x: t.clientX, y: t.clientY }
      declenche.current = false
      annuler()
      minuteur.current = setTimeout(() => {
        minuteur.current = null
        declenche.current = true
        onLong()
      }, DELAI)
    },
    onTouchMove: (e) => {
      const t = e.touches[0]
      const d = depart.current
      if (d && Math.hypot(t.clientX - d.x, t.clientY - d.y) > TOLERANCE) annuler()
    },
    // Après un appui long, le clic de fin de toucher tomberait sur ce qui est
    // maintenant sous le doigt (le voile de la feuille, qui la fermerait) : annulé.
    onTouchEnd: (e) => {
      annuler()
      if (declenche.current) {
        e.preventDefault()
        declenche.current = false
      }
    },
    onTouchCancel: annuler,
    onContextMenu: (e) => {
      e.preventDefault()
      annuler()
      if (declenche.current) return
      declenche.current = true
      onLong()
    },
  }

  const garde = (fn) => (e) => {
    if (declenche.current) {
      declenche.current = false
      return
    }
    fn(e)
  }

  return { ecouteurs, garde }
}
