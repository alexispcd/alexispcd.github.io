import { useCallback, useLayoutEffect, useRef } from 'react'
import { COURBE_DOUCE, DOUX } from '../styles/motion'

const REDUIRE = '(prefers-reduced-motion: reduce)'
/** Marque des animations posées ici, pour les reprendre sans toucher aux autres. */
const ID = 'flip'

/**
 * Arrête l'animation en cours d'un élément et renvoie son décalage visuel à cet instant
 * (place affichée moins place réelle) : un nouveau passage repart de là, sans saut.
 */
const reprendre = (el) => {
  const enCours = el.getAnimations?.().filter((a) => a.id === ID) ?? []
  if (enCours.length === 0) return { dx: 0, dy: 0, hauteur: null }
  const avec = el.getBoundingClientRect()
  for (const a of enCours) a.cancel()
  const sans = el.getBoundingClientRect()
  return { dx: avec.left - sans.left, dy: avec.top - sans.top, hauteur: avec.height }
}

/** Relève places et hauteurs actuelles, sans rien animer. */
const relever = (conteneur, positions, hauteurs) => {
  if (!conteneur || !positions.current) return
  const cadre = conteneur.getBoundingClientRect()
  const haut = cadre.top - conteneur.scrollTop
  const gauche = cadre.left - conteneur.scrollLeft
  for (const el of conteneur.querySelectorAll('[data-flip]')) {
    const r = el.getBoundingClientRect()
    positions.current.set(el.dataset.flip, { top: r.top - haut, left: r.left - gauche })
  }
  for (const el of conteneur.querySelectorAll('[data-flip-hauteur]')) {
    hauteurs.current.set(el.dataset.flipHauteur, el.getBoundingClientRect().height)
  }
}

/**
 * Éléments qui glissent à leur nouvelle place quand la liste change (technique FLIP) :
 * avant chaque peinture, chaque élément `[data-flip="<id>"]` du conteneur est comparé
 * à sa position précédente, puis ramené en douceur de l'ancienne à la nouvelle
 * (380 ms, courbe douce de motion.js). Un élément nouveau apparaît en fondu, sauf au
 * premier affichage. Positions prises dans le contenu du conteneur, défilement compris.
 * Un élément dans un autre élément animé (une ligne dans son jour) ne glisse que de
 * ce qui lui est propre : le déplacement de son parent est déjà animé. Rien avec
 * « Réduire les animations ».
 * - cle, tour : valeurs qui changent quand la liste change (les tâches), ou pour
 *   relancer un passage sans changement de liste (ligne lâchée sur son propre jour).
 * Un élément `[data-flip-hauteur="<id>"]` (le fond d'une carte de jour) passe aussi en
 * douceur de son ancienne hauteur à la nouvelle. Il doit être en position absolue,
 * hors du flux : animer la hauteur d'un élément du flux déplacerait ce qui le suit en
 * plus de son propre glissement, et tout sauterait.
 * Une action qui arrive pendant une animation repart de la place affichée.
 * Renvoie { depuis, sortir, releve } :
 * - depuis(id, { top, left }) : au prochain passage, l'élément part de ce rectangle de
 *   l'écran au lieu de sa place d'avant (ligne lâchée après un glisser) ;
 * - sortir(id) : l'élément s'efface et se replie (fondu et hauteur, 260 ms), ce qui
 *   remonte ce qui le suit en douceur ; promesse tenue à la fin, tout de suite sans
 *   élément ou avec « Réduire les animations ». Le retirer de la liste ensuite ;
 * - releve() : relève les places affichées tout de suite, sans rien animer (tâche
 *   lâchée après un glisser : la liste est déjà à sa nouvelle place, rien ne glisse).
 */
export const useFlip = (conteneurRef, cle, tour) => {
  const positions = useRef(null)
  const hauteurs = useRef(new Map())
  const departs = useRef(new Map())

  useLayoutEffect(() => {
    const conteneur = conteneurRef.current
    if (!conteneur) return
    const cadre = conteneur.getBoundingClientRect()
    const haut = cadre.top - conteneur.scrollTop
    const gauche = cadre.left - conteneur.scrollLeft
    const avant = positions.current
    const reduire = window.matchMedia?.(REDUIRE).matches
    const apres = new Map()
    const ecarts = new Map()
    const imposes = departs.current
    departs.current = new Map()

    // Dans l'ordre du document : un parent passe avant ses enfants.
    for (const el of conteneur.querySelectorAll('[data-flip]')) {
      const id = el.dataset.flip
      // Une animation encore en cours : on repart de la place affichée, pas de l'ancienne.
      const vu = typeof el.animate === 'function' ? reprendre(el) : { dx: 0, dy: 0 }
      const r = el.getBoundingClientRect()
      const pos = { top: r.top - haut, left: r.left - gauche }
      apres.set(id, pos)
      if (!avant || reduire || typeof el.animate !== 'function') continue

      const impose = imposes.get(id)
      const precedente = avant.get(id)
      const ancienne = impose
        ? { top: impose.top - haut, left: impose.left - gauche }
        : precedente && { top: precedente.top + vu.dy, left: precedente.left + vu.dx }
      if (!ancienne) {
        el.animate([{ opacity: 0 }, { opacity: 1 }], { id: ID, duration: DOUX.ouverture, easing: COURBE_DOUCE })
        continue
      }
      const parent = el.parentElement?.closest('[data-flip]')
      const ecartParent = (parent && conteneur.contains(parent) && ecarts.get(parent.dataset.flip)) || { dx: 0, dy: 0 }
      const dx = ancienne.left - pos.left - ecartParent.dx
      const dy = ancienne.top - pos.top - ecartParent.dy
      ecarts.set(id, { dx: dx + ecartParent.dx, dy: dy + ecartParent.dy })
      if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
        el.animate(
          [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }],
          { id: ID, duration: DOUX.deplacement, easing: COURBE_DOUCE },
        )
      }
    }
    positions.current = apres

    const nouvelles = new Map()
    for (const el of conteneur.querySelectorAll('[data-flip-hauteur]')) {
      const id = el.dataset.flipHauteur
      const vue = typeof el.animate === 'function' ? reprendre(el).hauteur : null
      const hauteur = el.getBoundingClientRect().height
      nouvelles.set(id, hauteur)
      const ancienne = vue ?? hauteurs.current.get(id)
      if (!avant || reduire || ancienne === undefined || typeof el.animate !== 'function') continue
      if (Math.abs(ancienne - hauteur) > 1) {
        el.animate(
          [{ height: `${ancienne}px` }, { height: `${hauteur}px` }],
          { id: ID, duration: DOUX.deplacement, easing: COURBE_DOUCE },
        )
      }
    }
    hauteurs.current = nouvelles
  }, [conteneurRef, cle, tour])

  const depuis = useCallback((id, rect) => { departs.current.set(id, rect) }, [])

  const sortir = useCallback((id) => {
    const el = conteneurRef.current?.querySelector(`[data-flip="${CSS.escape(id)}"]`)
    if (!el || typeof el.animate !== 'function' || window.matchMedia?.(REDUIRE).matches) return Promise.resolve()
    const hauteur = el.getBoundingClientRect().height
    el.style.overflow = 'hidden'
    const animation = el.animate(
      [{ opacity: 1, height: `${hauteur}px`, minHeight: '0px' }, { opacity: 0, height: '0px', minHeight: '0px' }],
      { duration: DOUX.fermeture, easing: COURBE_DOUCE, fill: 'forwards' },
    )
    // Une fois repliée, tout est relevé à sa place actuelle : le passage qui suit le
    // retrait ne doit rien faire glisser depuis les places d'avant la sortie.
    return animation.finished.then(() => relever(conteneurRef.current, positions, hauteurs), () => {})
  }, [conteneurRef])

  const releve = useCallback(() => relever(conteneurRef.current, positions, hauteurs), [conteneurRef])

  return { depuis, sortir, releve }
}
