import { useEffect, useId, useLayoutEffect, useRef } from 'react'
import { Box, Typography } from '@mui/material'
import { space } from '../styles/tokens'
import { useTitrePage } from './titrePage'

/**
 * Grand titre d'une page de module, en tête de page, comme « Le Cairn » sur l'Accueil :
 * `titre-app`, sous-ligne facultative en `secondaire` muted. Il défile avec la page ;
 * quand il est entièrement sorti de l'écran, la barre montre le titre dans une
 * capsule centrale. Posé par `Page` ; à poser à la main en tête des pages qui
 * n'utilisent pas `Page`. Rien hors du Cairn (pas de titre de page).
 */
const GrandTitre = ({ sx }) => {
  const ctx = useTitrePage()
  const ref = useRef(null)
  const id = useId()
  const signaler = ctx?.signaler
  const aTitre = Boolean(ctx?.titre)

  // Visible d'office au montage, avant le premier affichage : la capsule ne clignote
  // pas à l'arrivée sur la page. L'observateur corrige ensuite.
  useLayoutEffect(() => {
    if (signaler && aTitre) signaler(id, true)
  }, [id, signaler, aTitre])

  useEffect(() => {
    const el = ref.current
    if (!el || !signaler) return undefined
    // Visible tant qu'un pixel du titre reste à l'écran, même sous les boutons ou sous
    // l'heure (choix d'Alexis du 14 décembre 2026) : la capsule n'apparaît qu'une fois
    // le grand titre entièrement sorti.
    const observateur = new IntersectionObserver(
      ([entree]) => signaler(id, entree.isIntersecting),
    )
    observateur.observe(el)
    return () => {
      observateur.disconnect()
      signaler(id, false)
    }
  }, [id, signaler, aTitre])

  if (!aTitre) return null
  return (
    <Box ref={ref} sx={{ display: 'flex', flexDirection: 'column', gap: space[4], minWidth: 0, ...sx }}>
      <Typography variant="titre-app" component="h1" sx={{ overflowWrap: 'anywhere' }}>{ctx.titre}</Typography>
      {ctx.sousTitre && (
        <Typography variant="secondaire" sx={{ color: 'muted' }}>{ctx.sousTitre}</Typography>
      )}
    </Box>
  )
}

export default GrandTitre
