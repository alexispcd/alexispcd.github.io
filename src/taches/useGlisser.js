import { useCallback, useEffect, useRef, useState } from 'react'
import { vibrer } from './haptique'

/** Durée d'appui avant que la ligne se soulève. */
export const DUREE_APPUI = 250
/** Au-delà de ce déplacement avant la fin de l'appui, c'est un défilement. */
const SEUIL_MOUVEMENT = 8
/** Bande en haut et en bas du conteneur où la liste défile pendant le glisser. */
const BORD_DEFILEMENT = 90
const VITESSE_MAX = 14

/**
 * Appui long puis glisser d'une tâche d'un jour à l'autre.
 * - conteneurRef : le conteneur qui défile (défilement auto près des bords).
 * - onDeposer(id, jour) : tâche posée sur un autre jour que le sien.
 * Renvoie :
 * - poignees(tache, jour) : props à poser sur la zone touchable de la ligne ;
 * - section(jour) : ref à poser sur la carte d'un jour (cible de dépôt) ;
 * - appui : id de la ligne en cours d'appui (fond qui grise) ;
 * - glisse : { tache, x, y, largeur, decalageX, decalageY } pendant le glisser ;
 * - cible : jour sous le doigt pendant le glisser ;
 * - clicIgnore() : vrai une fois juste après un glisser (le toucher n'ouvre pas la tâche).
 */
export const useGlisser = ({ conteneurRef, onDeposer }) => {
  const [appui, setAppui] = useState(null)
  const [glisse, setGlisse] = useState(null)
  const [cible, setCible] = useState(null)
  const sections = useRef(new Map())
  const depart = useRef(null)
  const minuterie = useRef(null)
  const position = useRef({ x: 0, y: 0 })
  const cibleRef = useRef(null)
  const ignorerClic = useRef(false)
  const glisseRef = useRef(null)

  const jourSous = (y) => {
    let meilleur = null
    let distance = Infinity
    for (const [jour, el] of sections.current) {
      const r = el.getBoundingClientRect()
      if (y >= r.top && y <= r.bottom) return jour
      const d = Math.min(Math.abs(y - r.top), Math.abs(y - r.bottom))
      if (d < distance) { distance = d; meilleur = jour }
    }
    return meilleur
  }

  const arreter = useCallback(() => {
    clearTimeout(minuterie.current)
    minuterie.current = null
    depart.current = null
    glisseRef.current = null
    cibleRef.current = null
    setAppui(null)
    setGlisse(null)
    setCible(null)
  }, [])

  // Pendant le glisser : le toucher ne fait plus défiler la page (écouteur non passif),
  // la liste défile seule près des bords.
  const actif = glisse !== null
  useEffect(() => {
    if (!actif) return undefined
    const bloquer = (e) => e.preventDefault()
    document.addEventListener('touchmove', bloquer, { passive: false })
    let image = 0
    const defiler = () => {
      const el = conteneurRef.current
      if (el) {
        const r = el.getBoundingClientRect()
        const { y } = position.current
        let pas = 0
        if (y < r.top + BORD_DEFILEMENT) pas = -VITESSE_MAX * (1 - (y - r.top) / BORD_DEFILEMENT)
        else if (y > r.bottom - BORD_DEFILEMENT) pas = VITESSE_MAX * (1 - (r.bottom - y) / BORD_DEFILEMENT)
        if (pas !== 0) {
          el.scrollTop += Math.max(-VITESSE_MAX, Math.min(VITESSE_MAX, pas))
          const jour = jourSous(y)
          if (jour !== cibleRef.current) { cibleRef.current = jour; setCible(jour) }
        }
      }
      image = requestAnimationFrame(defiler)
    }
    image = requestAnimationFrame(defiler)
    return () => {
      document.removeEventListener('touchmove', bloquer)
      cancelAnimationFrame(image)
    }
  }, [actif, conteneurRef])

  useEffect(() => () => clearTimeout(minuterie.current), [])

  const poignees = (tache, jour) => ({
    onPointerDown: (e) => {
      if (e.button !== 0 || depart.current) return
      const rect = e.currentTarget.getBoundingClientRect()
      const element = e.currentTarget
      const pointerId = e.pointerId
      depart.current = { x: e.clientX, y: e.clientY }
      position.current = { x: e.clientX, y: e.clientY }
      setAppui(tache.id)
      minuterie.current = setTimeout(() => {
        minuterie.current = null
        vibrer()
        try { element.setPointerCapture(pointerId) } catch { /* pointeur déjà relâché */ }
        const etat = {
          tache,
          jour,
          x: position.current.x,
          y: position.current.y,
          largeur: rect.width,
          decalageX: depart.current.x - rect.left,
          decalageY: depart.current.y - rect.top,
        }
        glisseRef.current = etat
        cibleRef.current = jour
        setGlisse(etat)
        setCible(jour)
        setAppui(null)
      }, DUREE_APPUI)
    },
    onPointerMove: (e) => {
      if (!depart.current) return
      position.current = { x: e.clientX, y: e.clientY }
      if (!glisseRef.current) {
        const dx = e.clientX - depart.current.x
        const dy = e.clientY - depart.current.y
        if (Math.hypot(dx, dy) > SEUIL_MOUVEMENT) arreter()
        return
      }
      setGlisse((g) => (g ? { ...g, x: e.clientX, y: e.clientY } : g))
      const jourCible = jourSous(e.clientY)
      if (jourCible !== cibleRef.current) { cibleRef.current = jourCible; setCible(jourCible) }
    },
    onPointerUp: () => {
      const g = glisseRef.current
      const jourCible = cibleRef.current
      if (g) {
        ignorerClic.current = true
        if (jourCible && jourCible !== g.jour) onDeposer(g.tache.id, jourCible)
      }
      arreter()
    },
    onPointerCancel: arreter,
    onContextMenu: (e) => e.preventDefault(),
  })

  const section = (jour) => (el) => {
    if (el) sections.current.set(jour, el)
    else sections.current.delete(jour)
  }

  const clicIgnore = () => {
    if (!ignorerClic.current) return false
    ignorerClic.current = false
    return true
  }

  return { poignees, section, appui, glisse, cible, clicIgnore }
}
