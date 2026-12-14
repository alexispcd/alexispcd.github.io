import { useEffect, useId, useRef } from 'react'
import { Box, Typography } from '@mui/material'
import { space } from '../styles/tokens'
import { HAUT_BARRE } from './barreHaut'
import { useTitrePage } from './titrePage'

// Bas de la barre du haut en px, mesuré une fois (l'inset haut n'est lisible qu'en CSS).
const mesurerHautBarre = () => {
  const sonde = document.createElement('div')
  sonde.style.cssText = `position:fixed;visibility:hidden;pointer-events:none;top:0;height:${HAUT_BARRE}`
  document.body.appendChild(sonde)
  const hauteur = sonde.offsetHeight
  sonde.remove()
  return hauteur
}

/**
 * Grand titre d'une page de module, en tête de page, comme « Le Cairn » sur l'Accueil :
 * `titre-app`, sous-ligne facultative en `secondaire` muted. Il défile avec la page ;
 * quand il passe sous les boutons de la barre du haut, la barre montre le titre dans
 * une capsule centrale. Posé par `Page` ; à poser à la main en tête des pages qui
 * n'utilisent pas `Page`. Rien hors du Cairn (pas de titre de page).
 */
const GrandTitre = ({ sx }) => {
  const ctx = useTitrePage()
  const ref = useRef(null)
  const id = useId()
  const signaler = ctx?.signaler
  const aTitre = Boolean(ctx?.titre)

  useEffect(() => {
    const el = ref.current
    if (!el || !signaler) return undefined
    const observateur = new IntersectionObserver(
      ([entree]) => signaler(id, entree.isIntersecting),
      { rootMargin: `-${mesurerHautBarre()}px 0px 0px 0px` },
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
