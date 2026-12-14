import { useEffect, useId, useLayoutEffect, useRef } from 'react'
import { Box, Typography } from '@mui/material'
import { space } from '../styles/tokens'
import { useTitrePage } from './titrePage'

// Fondu croisé (choix G d'Alexis du 14 décembre 2026, après le titre qui s'envolait) :
// le grand titre s'efface en suivant le défilement pendant qu'il passe sous les boutons
// (de FONDU_DEBUT à FONDU_DEBUT + FONDU_LONG px), sans bouger d'ailleurs. Passé
// SEUIL_CAPSULE, la capsule du titre apparaît avec son ressort (AppHeader) ; elle repart
// sous SEUIL_RETOUR, l'écart évite les allers-retours.
const FONDU_DEBUT = 20
const FONDU_LONG = 70
const SEUIL_CAPSULE = 70
const SEUIL_RETOUR = 50

const borne = (v) => Math.max(0, Math.min(1, v))

// Plus proche parent qui défile : la zone de la page.
const zoneDe = (el) => {
  for (let n = el.parentElement; n; n = n.parentElement) {
    const { overflowY } = getComputedStyle(n)
    if (overflowY === 'auto' || overflowY === 'scroll') return n
  }
  return null
}

/**
 * Grand titre d'une page de module, en tête de page, comme « Le Cairn » sur l'Accueil :
 * `titre-app`, sous-ligne facultative en `secondaire` muted. Posé par `Page` ; à poser
 * à la main en tête des pages qui n'utilisent pas `Page`. Rien hors du Cairn.
 *
 * Au défilement (choix d'Alexis du 14 décembre 2026, G avec le ressort de C) : le
 * titre et sa sous-ligne s'effacent en suivant le doigt, sur place ; une fois le titre
 * presque effacé, la capsule du titre apparaît avec un ressort (AppHeader). « Réduire
 * les animations » : le titre défile simplement, la capsule apparaît quand il est
 * entièrement sorti.
 */
const GrandTitre = ({ sx }) => {
  const ctx = useTitrePage()
  const ref = useRef(null)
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
    if (!bloc || !signaler) return undefined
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

    let image = 0
    let capsule = null
    const suivre = () => {
      image = 0
      const haut = Math.max(0, zone.scrollTop)
      const f = borne((haut - FONDU_DEBUT) / FONDU_LONG)
      bloc.style.opacity = f > 0 ? String(1 - f) : ''
      const montrer = capsule ? haut >= SEUIL_RETOUR : haut > SEUIL_CAPSULE
      if (montrer !== capsule) {
        capsule = montrer
        signaler(id, !montrer)
      }
    }
    const demander = () => {
      if (!image) image = requestAnimationFrame(suivre)
    }
    suivre()
    zone.addEventListener('scroll', demander, { passive: true })
    return () => {
      cancelAnimationFrame(image)
      zone.removeEventListener('scroll', demander)
      bloc.style.opacity = ''
      signaler(id, false)
    }
  }, [id, signaler, aTitre])

  if (!aTitre) return null
  return (
    <Box ref={ref} sx={{ position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column', gap: space[4], minWidth: 0, ...sx }}>
      <Typography variant="titre-app" component="h1" sx={{ overflowWrap: 'anywhere' }}>
        {ctx.titre}
      </Typography>
      {ctx.sousTitre && (
        <Typography variant="secondaire" sx={{ color: 'muted' }}>{ctx.sousTitre}</Typography>
      )}
    </Box>
  )
}

export default GrandTitre
