import { useLayoutEffect, useRef, useState } from 'react'
import { EASE } from '../styles/motion'
import Boite from '../ui/Boite'

/** Durée du glissement, et du fondu des cartes. */
const DUREE = 320
const FONDU_SORTIE = 200

const suivants = (el) => {
  const liste = []
  for (let n = el.nextElementSibling; n; n = n.nextElementSibling) liste.push(n)
  return liste
}

const reduire = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/**
 * Bloc qui se déplie sans animer de hauteur (choix d'Alexis du 21 décembre 2026 :
 * l'animation de hauteur recalculait la page à chaque image et saccadait). Le bloc
 * prend sa place d'un coup, ce qui le suit dans la même colonne part de l'ancienne
 * place et glisse jusqu'à la nouvelle (transform seulement), les cartes arrivent en
 * fondu. Au repli : la suite remonte par-dessus les cartes qui s'effacent, puis le
 * bloc est retiré. Posé directement dans la colonne de la Page (les frères suivants
 * glissent, écart de la colonne compris).
 */
const DepliGlisse = ({ ouvert, children }) => {
  const [monte, setMonte] = useState(ouvert)
  if (ouvert && !monte) setMonte(true)
  // « Réduire les animations » : retiré tout de suite.
  if (!ouvert && monte && reduire()) setMonte(false)
  const ref = useRef(null)
  const animations = useRef([])
  const premier = useRef(true)

  const arreter = () => {
    animations.current.forEach((a) => a.cancel())
    animations.current = []
  }

  useLayoutEffect(() => {
    if (premier.current) {
      premier.current = false
      return
    }
    const el = ref.current
    if (!el) return
    arreter()
    if (reduire()) return
    const ecart = parseFloat(getComputedStyle(el.parentElement).rowGap) || 0
    const decalage = `translateY(${-(el.getBoundingClientRect().height + ecart)}px)`
    const options = { duration: DUREE, easing: EASE, fill: 'both' }
    const suite = suivants(el)
    if (ouvert) {
      animations.current = [
        ...suite.map((n) => n.animate([{ transform: decalage }, { transform: 'none' }], options)),
        el.animate([{ opacity: 0 }, { opacity: 1 }], options),
      ]
      // Une fois arrivés, plus rien d'animé : les styles reviennent à la normale.
      Promise.all(animations.current.map((a) => a.finished)).then(arreter, () => {})
      return
    }
    animations.current = [
      ...suite.map((n) => n.animate([{ transform: 'none' }, { transform: decalage }], options)),
      el.animate([{ opacity: 1 }, { opacity: 0 }], { ...options, duration: FONDU_SORTIE }),
    ]
    Promise.all(animations.current.map((a) => a.finished)).then(() => setMonte(false), () => {})
  }, [ouvert])

  // Bloc retiré : la suite est déjà à sa place, la remontée s'arrête dans la même image.
  useLayoutEffect(() => {
    if (!monte) arreter()
  }, [monte])

  if (!monte) return null
  return <Boite ref={ref}>{children}</Boite>
}

export default DepliGlisse
