import { useCallback, useEffect, useRef, useState } from 'react'
import { vibrer } from './haptique'

/** Durée d'appui avant que la ligne se soulève. */
export const DUREE_APPUI = 250
/** Au-delà de ce déplacement avant la fin de l'appui, c'est un défilement. */
const SEUIL_MOUVEMENT = 8
/** Bande en haut et en bas du conteneur où la liste défile pendant le glisser. */
const BORD_DEFILEMENT = 90
const VITESSE_MAX = 14

/** Place à l'écran de la copie qui suit le doigt. */
const placeDe = (g) => ({ top: g.y - g.decalageY, left: g.x - g.decalageX })

/**
 * Appui long puis glisser d'une tâche d'un jour à l'autre.
 * - conteneurRef : le conteneur qui défile (défilement auto près des bords).
 * - onLacher(id, rect, jour) : ligne lâchée ; rect ({ top, left }) est la place de la
 *   copie à l'écran, d'où la ligne repart en glissant ; jour : le jour visé s'il
 *   diffère du sien, sinon null (lâchée sur son jour ou glisser interrompu).
 * Renvoie :
 * - poignees(tache, jour) : props à poser sur la zone touchable de la ligne ;
 * - section(jour) : ref à poser sur la carte d'un jour (cible de dépôt) ;
 * - appui : id de la ligne en cours d'appui (fond qui grise) ;
 * - glisse : { tache, x, y, largeur, hauteur, decalageX, decalageY } pendant le glisser,
 *   décalages et taille pris sur la ligne entière ([data-flip]) ;
 * - cible : jour sous le doigt pendant le glisser ;
 * - clicIgnore() : vrai une fois juste après un glisser (le toucher n'ouvre pas la tâche).
 */
export const useGlisser = ({ conteneurRef, onLacher }) => {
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
  const onLacherRef = useRef(onLacher)
  useEffect(() => { onLacherRef.current = onLacher })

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

  // Filet de sécurité : sur iPhone, la fin d'un toucher n'arrive pas toujours sur la
  // ligne (défilement lancé, ligne déplacée, capture perdue). Sans lui, l'appui resterait
  // ouvert et plus aucune ligne ne réagirait. La ligne traite d'abord sa propre fin
  // (écouteurs de React, plus bas dans l'arbre) ; ceux-ci ne font que ce qu'elle a manqué.
  useEffect(() => {
    const fin = (annule) => () => {
      if (!depart.current) return
      const g = glisseRef.current
      if (g) {
        ignorerClic.current = true
        const jourCible = annule ? null : cibleRef.current
        onLacherRef.current(g.tache.id, placeDe(g), jourCible && jourCible !== g.jour ? jourCible : null)
      }
      arreter()
    }
    const lache = fin(false)
    const annule = fin(true)
    // La liste défile pendant l'attente de l'appui long : ce n'était pas un appui long.
    const defile = () => { if (depart.current && !glisseRef.current) arreter() }
    const el = conteneurRef.current
    document.addEventListener('pointerup', lache)
    document.addEventListener('touchend', lache)
    document.addEventListener('pointercancel', annule)
    document.addEventListener('touchcancel', annule)
    el?.addEventListener('scroll', defile, { passive: true })
    return () => {
      document.removeEventListener('pointerup', lache)
      document.removeEventListener('touchend', lache)
      document.removeEventListener('pointercancel', annule)
      document.removeEventListener('touchcancel', annule)
      el?.removeEventListener('scroll', defile)
    }
  }, [arreter, conteneurRef])

  const poignees = (tache, jour) => ({
    onPointerDown: (e) => {
      if (e.button !== 0) return
      if (depart.current) {
        // Un glisser en cours garde la main ; un appui resté ouvert est oublié.
        if (glisseRef.current) return
        arreter()
      }
      const element = e.currentTarget
      const rect = (element.closest('[data-flip]') ?? element).getBoundingClientRect()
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
          hauteur: rect.height,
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
        onLacher(g.tache.id, placeDe(g), jourCible && jourCible !== g.jour ? jourCible : null)
      }
      arreter()
    },
    onPointerCancel: () => {
      const g = glisseRef.current
      if (g) onLacher(g.tache.id, placeDe(g), null)
      arreter()
    },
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
