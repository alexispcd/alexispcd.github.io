import { useRef, useState } from 'react'
import { radius, size } from '../styles/tokens'
import { DURATION, transition } from '../styles/motion'
import Boite from './Boite'

const PASTILLE = 22

const borner = (v, min, max) => Math.min(max, Math.max(min, v))
const arrondir = (v, min, pas) => Math.round((v - min) / pas) * pas + min

/**
 * Curseur du Design System (remplace Slider de MUI) : une poignée, ou deux pour une
 * plage. Piste track de 4 px, part choisie en ink, poignées ink de 22 px dans une
 * cible de 44 px. Toucher la piste y amène la poignée la plus proche ; chaque poignée
 * est un `slider` réglable aux flèches (Page haut et bas : dix pas, Début et Fin).
 * - valeur : un nombre, ou [bas, haut] pour une plage (les poignées ne se croisent pas).
 * - min, max, pas ; onChange(nouvelle valeur, même forme que `valeur`).
 * - libelle : nom pour le lecteur d'écran (« Pente », puis « minimum » et « maximum »),
 *   formater(v) : texte lu de la valeur (« 4 % »).
 */
const Curseur = ({ valeur, min, max, pas = 1, onChange, libelle, formater = String, sx }) => {
  const plage = Array.isArray(valeur)
  const valeurs = plage ? valeur : [valeur]
  const piste = useRef(null)
  const [tenue, setTenue] = useState(null)

  // Une valeur hors bornes (réglage par défaut plus large que le curseur) reste au bord.
  const part = (v) => borner(((v - min) / (max - min)) * 100, 0, 100)

  const changer = (i, brute) => {
    let v = borner(arrondir(brute, min, pas), min, max)
    if (plage) {
      v = i === 0 ? Math.min(v, valeurs[1]) : Math.max(v, valeurs[0])
      if (v === valeurs[i]) return
      const suivantes = [...valeurs]
      suivantes[i] = v
      onChange?.(suivantes)
    } else if (v !== valeurs[0]) {
      onChange?.(v)
    }
  }

  const valeurAuPoint = (x) => {
    const r = piste.current.getBoundingClientRect()
    return min + ((x - r.left) / r.width) * (max - min)
  }

  const appuyer = (e) => {
    if (e.button !== undefined && e.button !== 0) return
    const v = valeurAuPoint(e.clientX)
    // Poignée la plus proche ; à égalité (poignées confondues), celle qui peut aller dans ce sens.
    let i = 0
    if (plage) {
      const d0 = Math.abs(v - valeurs[0])
      const d1 = Math.abs(v - valeurs[1])
      i = d1 < d0 || (d1 === d0 && v > valeurs[1]) ? 1 : 0
    }
    e.currentTarget.setPointerCapture(e.pointerId)
    setTenue(i)
    changer(i, v)
    e.currentTarget.parentElement.querySelectorAll('[role="slider"]')[i]?.focus({ preventScroll: true })
  }

  const bouger = (e) => {
    if (tenue === null) return
    changer(tenue, valeurAuPoint(e.clientX))
  }

  const lacher = () => setTenue(null)

  const clavier = (i) => (e) => {
    const v = valeurs[i]
    const sauts = { ArrowRight: pas, ArrowUp: pas, ArrowLeft: -pas, ArrowDown: -pas, PageUp: pas * 10, PageDown: -pas * 10 }
    if (e.key in sauts) changer(i, v + sauts[e.key])
    else if (e.key === 'Home') changer(i, min)
    else if (e.key === 'End') changer(i, max)
    else return
    e.preventDefault()
  }

  const debut = plage ? part(valeurs[0]) : 0
  const fin = part(valeurs[valeurs.length - 1])
  const anime = tenue === null ? transition(['left', 'right', 'width'], DURATION.fade) : 'none'

  return (
    <Boite sx={[{ position: 'relative', height: size.cible, mx: `${PASTILLE / 2}px`, touchAction: 'none' }, sx]}>
      <Boite
        ref={piste}
        onPointerDown={appuyer}
        onPointerMove={bouger}
        onPointerUp={lacher}
        onPointerCancel={lacher}
        sx={{ position: 'absolute', inset: `0 -${PASTILLE / 2}px`, cursor: 'pointer' }}
      />
      <Boite aria-hidden="true" sx={{ position: 'absolute', left: 0, right: 0, top: '20px', height: '4px', borderRadius: radius.pill, bgcolor: 'track', pointerEvents: 'none' }}>
        <Boite sx={{ position: 'absolute', top: 0, bottom: 0, left: `${debut}%`, width: `${fin - debut}%`, borderRadius: radius.pill, bgcolor: 'ink', transition: anime }} />
      </Boite>
      {valeurs.map((v, i) => (
        <Boite
          key={i}
          role="slider"
          tabIndex={0}
          aria-label={plage ? `${libelle}, ${i === 0 ? 'minimum' : 'maximum'}` : libelle}
          aria-valuemin={plage && i === 1 ? valeurs[0] : min}
          aria-valuemax={plage && i === 0 ? valeurs[1] : max}
          aria-valuenow={v}
          aria-valuetext={formater(v)}
          onKeyDown={clavier(i)}
          sx={{
            position: 'absolute',
            top: 0,
            left: `${part(v)}%`,
            width: size.cible,
            height: size.cible,
            ml: `calc(${size.cible} / -2)`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            pointerEvents: 'none',
            outline: 'none',
            transition: tenue === null ? transition('left', DURATION.fade) : 'none',
            zIndex: tenue === i ? 2 : 1,
            '&:focus-visible > span': { outline: '2px solid var(--ink)', outlineOffset: '2px' },
            '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
          }}
        >
          <Boite
            component="span"
            sx={{
              width: `${PASTILLE}px`,
              height: `${PASTILLE}px`,
              borderRadius: radius.pill,
              bgcolor: 'ink',
              border: '3px solid var(--surface)',
              transform: tenue === i ? 'scale(1.15)' : 'none',
              transition: transition('transform', DURATION.press),
            }}
          />
        </Boite>
      ))}
    </Boite>
  )
}

export default Curseur
