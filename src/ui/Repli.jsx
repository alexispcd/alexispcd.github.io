import { useEffectEvent, useLayoutEffect, useRef, useState } from 'react'
import { EASE } from '../styles/motion'
import Boite from './Boite'

const durees = (timeout) => (typeof timeout === 'number' ? { enter: timeout, exit: timeout } : timeout)

/**
 * Bloc qui s'ouvre et se referme en hauteur (remplace Collapse de MUI, toujours démonté
 * une fois refermé). Même structure : `.repli` (porte `sx`) > `.repli-enveloppe` >
 * `.repli-interieur` (viser ce dernier dans sx, comme .MuiCollapse-wrapperInner).
 * - ouvert ; appear : anime aussi la première arrivée ; onExited : une fois refermé.
 * - timeout : nombre ou { enter, exit } en ms ; easing : courbe (EASE par défaut).
 * - fondu : le contenu apparaît et s'efface en même temps (Collapse et Fade de MUI).
 * Animé par l'API Web Animations : un changement en cours de route repart de la hauteur affichée.
 */
const Repli = ({ ouvert, appear = false, timeout, easing = EASE, fondu = false, onExited, sx, children }) => {
  const [monte, setMonte] = useState(ouvert)
  if (ouvert && !monte) setMonte(true)
  // Démonté une fois refermé : rouvert, il part de zéro (sinon il arrivait d'un coup
  // à sa hauteur, seule la fermeture était animée ; retour d'Alexis du 20 décembre 2026).
  const dejaMonte = useRef(ouvert)
  const racine = useRef(null)
  const interieur = useRef(null)
  const premier = useRef(true)
  const animations = useRef([])

  const animer = useEffectEvent((entree) => {
    const el = racine.current
    const dedans = interieur.current
    if (!el || !dedans) return
    const zero = entree && !dejaMonte.current
    dejaMonte.current = true
    const depart = zero ? 0 : el.getBoundingClientRect().height
    const fin = entree ? dedans.getBoundingClientRect().height : 0
    const opaciteDepart = zero ? 0 : Number(getComputedStyle(dedans).opacity)
    animations.current.forEach((a) => a.cancel())
    const { enter, exit } = durees(timeout ?? 0)
    const options = { duration: entree ? enter : exit, easing, fill: 'forwards' }
    el.style.overflow = 'hidden'
    const hauteur = el.animate([{ height: `${depart}px` }, { height: `${fin}px` }], options)
    animations.current = [hauteur]
    if (fondu) {
      animations.current.push(dedans.animate([{ opacity: opaciteDepart }, { opacity: entree ? 1 : 0 }], options))
    }
    hauteur.onfinish = () => {
      if (entree) {
        animations.current.forEach((a) => a.cancel())
        animations.current = []
        el.style.overflow = ''
      } else {
        dejaMonte.current = false
        setMonte(false)
        onExited?.()
      }
    }
  })

  useLayoutEffect(() => {
    if (premier.current) {
      premier.current = false
      if (!ouvert || !appear) return
      // Première arrivée : part de zéro.
      animations.current = [racine.current.animate([{ height: '0px' }, { height: '0px' }], { duration: 0, fill: 'forwards' })]
      if (fondu) interieur.current.style.opacity = '0'
      animer(true)
      interieur.current.style.opacity = ''
      return
    }
    animer(ouvert)
  }, [ouvert, appear, fondu])

  if (!monte) return null
  return (
    <Boite ref={racine} className="repli" sx={sx}>
      <div className="repli-enveloppe" style={{ display: 'flex', width: '100%' }}>
        <div className="repli-interieur" ref={interieur} style={{ width: '100%' }}>
          {children}
        </div>
      </div>
    </Boite>
  )
}

export default Repli
