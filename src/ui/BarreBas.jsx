import { useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Box, Typography } from '@mui/material'
import { SPACE_BAS, radius, space } from '../styles/tokens'
import { HAUTEUR_BARRE, MARGE_BARRE, OMBRE_FLOTTANTE, RAYON_BARRE } from './barreFlottante'
import { useBarre } from './useBarre'
import { useBarreBasMessage } from './useMessage'
import Apparition from './Apparition'

// Boutons de la capsule : pilules concentriques à la capsule (30 - 6 = 24).
const RAYON_BOUTON = `${RAYON_BARRE - MARGE_BARRE}px`
const HAUTEUR_DEDANS = `${HAUTEUR_BARRE - 2 * MARGE_BARRE}px`

// Fond flouté et ombre portée de la barre d'onglets de Repas : la capsule flotte
// au-dessus du contenu qui défile (exception au Design System, choisie pour Repas,
// étendue à toutes les barres du bas le 13 décembre 2026).
const FLOTTANT = {
  bgcolor: 'color-mix(in srgb, var(--surface) 90%, transparent)',
  backdropFilter: 'blur(18px)',
  WebkitBackdropFilter: 'blur(18px)',
  boxShadow: `${OMBRE_FLOTTANTE}, inset 0 0 0 1px var(--line)`,
}

/**
 * Barre du bas d'une page, en capsule flottante comme la barre d'onglets de Repas :
 * 60 px, rayon 30, marge intérieure 6, boutons en pilule de 48 px ; mêmes écarts
 * (concentrique aux coins de l'écran quand l'app est installée bord à bord, sinon
 * 16 px des côtés et SPACE_BAS en bas, voir barreFlottante.js et useBarre).
 * À poser en dernier enfant du conteneur qui défile (Page `bas`) : une cale de sa
 * hauteur garde sa place en fin de page, et la barre elle-même est fixe, rendue dans
 * body (portail). Sticky, elle suivait le rebond d'iOS en fin de défilement et
 * remontait au milieu de l'écran ; fixe et hors de la page, aucun ancêtre transformé
 * ni rebond ne la déplace.
 * - phrase : facultative, dans une pastille floutée centrée au-dessus de la capsule (la
 *   raison d'un bouton désactivé, avec `raisonDansBarre` sur le Bouton).
 * - phraseId : id facultatif de la phrase, pour un aria-describedby sur le bouton.
 * - children : les boutons (ou une BarreAttente `barre`), en rangée, écartés de 6 px.
 * Le Message se pose 12 px au-dessus d'elle (useBarreBasMessage).
 */
const BarreBas = ({ phrase, phraseId, children }) => {
  const ref = useRef(null)
  useBarreBasMessage(ref)
  const { cote, bas } = useBarre()
  // Hauteur de la barre fixe, reportée sur la cale (la pastille l'agrandit).
  const [hauteur, setHauteur] = useState(0)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return undefined
    const mesurer = () => setHauteur(el.offsetHeight)
    mesurer()
    const observateur = new ResizeObserver(mesurer)
    observateur.observe(el)
    return () => observateur.disconnect()
  }, [])

  const barre = (
    <Box
      ref={ref}
      sx={{
        position: 'fixed',
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 1100,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        pt: space[12],
        px: `${cote}px`,
        pb: bas == null ? SPACE_BAS : `${bas}px`,
        // Le contenu reste touchable autour de la capsule et de la pastille.
        pointerEvents: 'none',
      }}
    >
      {/* La pastille s'ouvre et se referme en hauteur : la capsule ne saute pas. */}
      <Apparition ouvert={Boolean(phrase)} sx={{ pb: space[8], maxWidth: '100%' }}>
        {phrase && (
          <Typography
            id={phraseId}
            variant="secondaire"
            sx={{
              ...FLOTTANT,
              color: 'muted',
              textAlign: 'center',
              borderRadius: radius.pill,
              px: space[12],
              py: '6px',
            }}
          >
            {phrase}
          </Typography>
        )}
      </Apparition>
      <Box
        sx={{
          ...FLOTTANT,
          alignSelf: 'stretch',
          display: 'flex',
          gap: `${MARGE_BARRE}px`,
          height: HAUTEUR_BARRE,
          p: `${MARGE_BARRE}px`,
          boxSizing: 'border-box',
          borderRadius: `${RAYON_BARRE}px`,
          pointerEvents: 'auto',
          '& > .MuiButtonBase-root': { height: HAUTEUR_DEDANS, borderRadius: RAYON_BOUTON },
          '& > :not(.MuiButtonBase-root)': { height: HAUTEUR_DEDANS, px: space[16], gap: '6px' },
        }}
      >
        {children}
      </Box>
    </Box>
  )

  return (
    <>
      <Box aria-hidden sx={{ flexShrink: 0, height: `${hauteur}px` }} />
      {createPortal(barre, document.body)}
    </>
  )
}

export default BarreBas
