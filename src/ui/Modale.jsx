import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react'
import { EASE } from '../styles/motion'
import Boite from './Boite'
import Portail from './Portail'
import { useThemeCairn } from './themeCairn'
import { veil } from '../styles/tokens'

const durees = (timeout) => (typeof timeout === 'number' ? { enter: timeout, exit: timeout } : timeout)

// Éléments de body masqués aux lecteurs d'écran pendant qu'une modale est ouverte.
const masquerLeReste = (racine) => {
  const masques = [...document.body.children].filter((el) => el !== racine
    && !el.contains(racine)
    && el.getAttribute('aria-hidden') !== 'true'
    && !['SCRIPT', 'STYLE', 'LINK'].includes(el.tagName))
  masques.forEach((el) => el.setAttribute('aria-hidden', 'true'))
  return () => masques.forEach((el) => el.removeAttribute('aria-hidden'))
}

/**
 * Fenêtre posée sur la page voilée (remplace Modal de MUI et sa Backdrop) : portail dans
 * body, zIndex 1300, voile du thème qui couvre tout l'écran (fondu), Échap et toucher le
 * voile appellent onFermer, défilement de body bloqué, reste de la page masqué aux
 * lecteurs d'écran, focus gardé dedans et rendu à la fermeture.
 * - ouverte, onFermer ; timeout : nombre ou { enter, exit } en ms, easing.
 * - refGlisse : élément qui monte du bas de l'écran à l'ouverture et y redescend
 *   (Slide de MUI), il reçoit le focus ; children : le contenu, rendu tant que la
 *   fermeture n'est pas finie.
 */
const Modale = ({ ouverte, onFermer, timeout = 0, easing = EASE, refGlisse, children }) => {
  const [monte, setMonte] = useState(ouverte)
  if (ouverte && !monte) setMonte(true)
  const mode = useThemeCairn().palette.mode
  const racine = useRef(null)
  const voile = useRef(null)
  const animations = useRef([])

  const animer = useEffectEvent((entree) => {
    const el = racine.current
    const feuille = refGlisse?.current
    if (!el || !voile.current) return
    const { enter, exit } = durees(timeout)
    const options = { duration: entree ? enter : exit, easing, fill: 'forwards' }
    const opacite = Number(getComputedStyle(voile.current).opacity)
    const decale = feuille ? new DOMMatrixReadOnly(getComputedStyle(feuille).transform).m42 : 0
    animations.current.forEach((a) => a.cancel())
    const hors = feuille ? Math.max(0, window.innerHeight - feuille.getBoundingClientRect().top + decale) : 0
    const depart = animations.current.length ? decale : (entree ? hors : 0)
    const anims = [voile.current.animate(
      [{ opacity: animations.current.length ? opacite : (entree ? 0 : 1) }, { opacity: entree ? 1 : 0 }],
      options,
    )]
    if (feuille) {
      anims.push(feuille.animate(
        [{ transform: `translateY(${depart}px)` }, { transform: `translateY(${entree ? 0 : hors}px)` }],
        options,
      ))
    }
    animations.current = anims
    anims[0].onfinish = () => {
      if (entree) {
        anims.forEach((a) => a.cancel())
        animations.current = []
      } else {
        setMonte(false)
      }
    }
  })

  useLayoutEffect(() => {
    if (monte) animer(ouverte)
  }, [ouverte, monte])

  // Ouverte : défilement bloqué, reste masqué, focus dedans ; rendu à la fermeture.
  const ouvrir = useEffectEvent(() => {
    const avant = document.activeElement
    const debordement = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const demasquer = masquerLeReste(racine.current)
    const cible = refGlisse?.current ?? racine.current
    cible?.focus({ preventScroll: true })
    // Focus qui sort de la modale (Tab au bout, clic ailleurs) : ramené dedans.
    const garder = (e) => {
      if (racine.current && !racine.current.contains(e.target)) {
        (refGlisse?.current ?? racine.current)?.focus({ preventScroll: true })
      }
    }
    document.addEventListener('focusin', garder)
    return () => {
      document.removeEventListener('focusin', garder)
      demasquer()
      document.body.style.overflow = debordement
      if (avant instanceof HTMLElement && avant.isConnected) avant.focus({ preventScroll: true })
    }
  })

  useEffect(() => {
    if (!ouverte) return undefined
    return ouvrir()
  }, [ouverte])

  if (!monte) return null
  return (
    <Portail>
      <Boite
        ref={racine}
        role="presentation"
        tabIndex={-1}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && ouverte) {
            e.stopPropagation()
            onFermer?.()
          }
        }}
        sx={{ position: 'fixed', zIndex: 1300, inset: 0, outline: 'none' }}
      >
        <Boite
          ref={voile}
          aria-hidden="true"
          onClick={() => ouverte && onFermer?.()}
          sx={{
            position: 'fixed',
            inset: 0,
            zIndex: -1,
            bgcolor: veil(mode),
            WebkitTapHighlightColor: 'transparent',
          }}
        />
        {children}
      </Boite>
    </Portail>
  )
}

export default Modale
