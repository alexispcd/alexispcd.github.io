import { useEffect, useId, useLayoutEffect, useRef } from 'react'
import { Box, Typography } from '@mui/material'
import { space } from '../styles/tokens'
import { MARGE_BARRE_HAUT } from './barreHaut'
import { useTitrePage } from './titrePage'

// Le titre s'envole dans la capsule (choix D du 14 décembre 2026), déclenché par le
// défilement et jamais arrêté à mi-chemin (demande d'Alexis) : il part passé
// SEUIL_PART et revient sous SEUIL_REVIENT, l'écart évite les allers-retours.
const SEUIL_PART = 24
const SEUIL_REVIENT = 12
const DUREE_VOL = 280
// Taille du titre dans la capsule (titre-barre, 17 px) sur celle du grand titre (34 px).
const ECHELLE_FIN = 0.5
// Centre de la capsule du titre sous l'inset haut : 16 px d'écart, boutons de 44 px.
const CENTRE_CAPSULE = MARGE_BARRE_HAUT + 22

const borne = (v) => Math.max(0, Math.min(1, v))
const adoucir = (p) => (p < 0.5 ? 2 * p * p : 1 - ((-2 * p + 2) ** 2) / 2)

// Plus proche parent qui défile : la zone de la page.
const zoneDe = (el) => {
  for (let n = el.parentElement; n; n = n.parentElement) {
    const { overflowY } = getComputedStyle(n)
    if (overflowY === 'auto' || overflowY === 'scroll') return n
  }
  return null
}

// Inset haut de l'écran en px (env() n'est lisible qu'à travers un élément).
const insetHaut = () => {
  const sonde = document.createElement('div')
  sonde.style.cssText = 'position:fixed;top:0;height:env(safe-area-inset-top, 0px);visibility:hidden;pointer-events:none'
  document.body.appendChild(sonde)
  const h = sonde.offsetHeight
  sonde.remove()
  return h
}

/**
 * Grand titre d'une page de module, en tête de page, comme « Le Cairn » sur l'Accueil :
 * `titre-app`, sous-ligne facultative en `secondaire` muted. Posé par `Page` ; à poser
 * à la main en tête des pages qui n'utilisent pas `Page`. Rien hors du Cairn.
 *
 * Au défilement (choix d'Alexis du 14 décembre 2026, D et C) : passé un seuil, le
 * titre rétrécit et glisse jusqu'au centre de la barre du haut d'un seul trait, la
 * sous-ligne s'efface ; arrivé, il laisse la place à la capsule du titre, qui apparaît
 * avec un ressort (AppHeader). Revenu en haut, il redescend d'un trait. Jamais d'état
 * intermédiaire. « Réduire les animations » : le
 * titre défile simplement, la capsule apparaît quand il est entièrement sorti.
 */
const GrandTitre = ({ sx }) => {
  const ctx = useTitrePage()
  const ref = useRef(null)
  const refTexte = useRef(null)
  const refSous = useRef(null)
  const id = useId()
  const signaler = ctx?.signaler
  const aTitre = Boolean(ctx?.titre)

  // Visible d'office au montage, avant le premier affichage : la capsule ne clignote
  // pas à l'arrivée sur la page. Le suivi corrige ensuite.
  useLayoutEffect(() => {
    if (signaler && aTitre) signaler(id, true)
  }, [id, signaler, aTitre])

  useEffect(() => {
    const bloc = ref.current
    const texte = refTexte.current
    if (!bloc || !texte || !signaler) return undefined
    const zone = zoneDe(bloc)
    const reduire = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    if (!zone || reduire) {
      // Visible tant qu'un pixel du titre reste à l'écran.
      const observateur = new IntersectionObserver(
        ([entree]) => signaler(id, entree.isIntersecting),
      )
      observateur.observe(bloc)
      return () => {
        observateur.disconnect()
        signaler(id, false)
      }
    }

    const inset = insetHaut()
    let image = 0
    let arrive = null
    let cible = 0
    let p = 0
    let avant = 0
    let premier = true
    const suivre = (maintenant) => {
      image = 0
      const haut = Math.max(0, zone.scrollTop)
      if (cible === 0 && haut > SEUIL_PART) cible = 1
      else if (cible === 1 && haut < SEUIL_REVIENT) cible = 0
      // Avance du vol au temps, pas au doigt : il va toujours au bout.
      const dt = avant ? Math.min(64, maintenant - avant) : 0
      avant = maintenant
      // Défilement repris à l'arrivée sur la page : le titre est déjà à sa place.
      if (premier) {
        premier = false
        p = cible
      } else if (p !== cible) p = cible > p ? Math.min(1, p + dt / DUREE_VOL) : Math.max(0, p - dt / DUREE_VOL)
      const e = adoucir(p)
      const k = 1 + (ECHELLE_FIN - 1) * e
      // Place sans transformation : celle du bloc (le texte en est le premier enfant),
      // relue à chaque image pour suivre le défilement pendant le vol.
      const r = bloc.getBoundingClientRect()
      const w = texte.offsetWidth
      const h = texte.offsetHeight
      const gauche = (window.innerWidth - w * ECHELLE_FIN) / 2
      const hautCapsule = inset + CENTRE_CAPSULE - (h * ECHELLE_FIN) / 2
      const dx = (gauche - r.left) * e
      const dy = (hautCapsule - r.top) * e
      const fini = p >= 1
      texte.style.transform = e > 0 ? `translate3d(${dx}px, ${dy}px, 0) scale(${k})` : ''
      texte.style.opacity = fini ? '0' : ''
      if (refSous.current) refSous.current.style.opacity = e > 0 ? String(borne(1 - e * 2)) : ''
      if (fini !== arrive) {
        arrive = fini
        signaler(id, !fini)
      }
      if (p !== cible) image = requestAnimationFrame(suivre)
      else avant = 0
    }
    const demander = () => {
      if (!image) image = requestAnimationFrame(suivre)
    }
    suivre(performance.now())
    zone.addEventListener('scroll', demander, { passive: true })
    window.addEventListener('resize', demander)
    const observateur = new ResizeObserver(demander)
    observateur.observe(bloc)
    return () => {
      cancelAnimationFrame(image)
      zone.removeEventListener('scroll', demander)
      window.removeEventListener('resize', demander)
      observateur.disconnect()
      texte.style.transform = ''
      texte.style.opacity = ''
      signaler(id, false)
    }
  }, [id, signaler, aTitre])

  if (!aTitre) return null
  return (
    <Box ref={ref} sx={{ position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column', gap: space[4], minWidth: 0, ...sx }}>
      <Typography variant="titre-app" component="h1" sx={{ overflowWrap: 'anywhere' }}>
        <Box
          component="span"
          ref={refTexte}
          sx={{ display: 'inline-block', maxWidth: '100%', transformOrigin: 'left top', willChange: 'transform', transition: 'opacity 120ms linear' }}
        >
          {ctx.titre}
        </Box>
      </Typography>
      {ctx.sousTitre && (
        <Typography ref={refSous} variant="secondaire" sx={{ color: 'muted' }}>{ctx.sousTitre}</Typography>
      )}
    </Box>
  )
}

export default GrandTitre
