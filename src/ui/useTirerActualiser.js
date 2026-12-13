import { useCallback, useEffect, useRef, useState } from 'react'
import { useMessage } from './useMessage'
import { texteErreur } from '../lib/reseau'

// Doigt tiré de 130 px depuis le haut de la liste : l'actualisation part au lâcher.
// 80 px partait trop facilement (13 décembre 2026).
const SEUIL = 130
// Mouvement au-delà duquel le geste compte, et attente au-delà de laquelle un geste
// qui n'a pas encore bougé est un appui long (glisser une tâche, un repas), pas un tirage.
const TOLERANCE = 8
const APPUI_LONG = 250
// Durée minimale de l'attente affichée, pour que le loader se voie.
const DUREE_MIN = 600

/**
 * Hauteur minimale du contenu d'une zone qui se tire : un pixel de plus que la zone,
 * pour qu'iOS la fasse toujours rebondir (sans défilement possible, rien ne bougerait
 * sous le doigt). D'où la tolérance d'un pixel sur la position de départ.
 */
export const REBOND = 'calc(100% + 1px)'

const creerEtat = () => {
  let etat = { tirage: 0, enCours: false }
  const abonnes = new Set()
  return {
    lire: () => etat,
    abonner: (f) => {
      abonnes.add(f)
      return () => abonnes.delete(f)
    },
    poser: (changes) => {
      const suivant = { ...etat, ...changes }
      if (suivant.tirage === etat.tirage && suivant.enCours === etat.enCours) return
      etat = suivant
      abonnes.forEach((f) => f())
    },
  }
}

/**
 * Tirer pour actualiser : sur la zone qui défile branchée par `brancher` (ref), un
 * doigt qui descend alors que la liste est en haut tire ; lâché au-delà du seuil,
 * `actualiser()` part (une promesse). La liste remonte tout de suite, le loader reste
 * le temps de l'attente. Un échec part en Message.
 * L'avancement du tirage (0 à 1) et l'attente vivent dans `etat`, lu par le loader
 * (useSyncExternalStore) : la page ne se redessine pas à chaque mouvement du doigt.
 * Écouteurs passifs : le rebond natif reste tel quel.
 */
export const useTirerActualiser = ({ actualiser, desactive = false }) => {
  const { afficher } = useMessage()
  const [etat] = useState(creerEtat)
  const [el, setEl] = useState(null)
  const actualiserRef = useRef(actualiser)
  const desactiveRef = useRef(desactive)
  const afficherRef = useRef(afficher)
  useEffect(() => {
    actualiserRef.current = actualiser
    desactiveRef.current = desactive
    afficherRef.current = afficher
  })

  // Une ref qui passe à null (rendu suivant d'une ref en ligne) garde l'élément connu.
  const brancher = useCallback((noeud) => { if (noeud) setEl(noeud) }, [])

  useEffect(() => {
    if (!el) return undefined
    let geste = null

    const lancer = () => {
      etat.poser({ enCours: true })
      const attente = new Promise((r) => setTimeout(r, DUREE_MIN))
      Promise.all([Promise.resolve().then(() => actualiserRef.current?.()), attente])
        .catch((e) => afficherRef.current(texteErreur(e, "L'actualisation n'a pas abouti.")))
        .finally(() => etat.poser({ enCours: false }))
    }

    const debut = (e) => {
      geste = null
      if (desactiveRef.current || etat.lire().enCours || e.touches.length > 1 || el.scrollTop > 1) return
      geste = { y: e.touches[0].clientY, t: e.timeStamp, bouge: false, annule: false }
    }
    const mouvement = (e) => {
      if (!geste) return
      const d = e.touches[0].clientY - geste.y
      if (!geste.bouge && Math.abs(d) > TOLERANCE) {
        geste.bouge = true
        if (e.timeStamp - geste.t > APPUI_LONG || d < 0) geste.annule = true
      }
      if (desactiveRef.current || el.scrollTop > 1) geste.annule = true
      etat.poser({ tirage: geste.annule ? 0 : Math.max(0, Math.min(1, d / SEUIL)) })
    }
    const fin = () => {
      if (!geste) return
      const pret = !geste.annule && etat.lire().tirage >= 1
      geste = null
      etat.poser({ tirage: 0 })
      if (pret) lancer()
    }

    el.addEventListener('touchstart', debut, { passive: true })
    el.addEventListener('touchmove', mouvement, { passive: true })
    el.addEventListener('touchend', fin, { passive: true })
    el.addEventListener('touchcancel', fin, { passive: true })
    return () => {
      el.removeEventListener('touchstart', debut)
      el.removeEventListener('touchmove', mouvement)
      el.removeEventListener('touchend', fin)
      el.removeEventListener('touchcancel', fin)
    }
  }, [el, etat])

  return { brancher, etat }
}
