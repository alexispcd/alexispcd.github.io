import { useCallback, useState } from 'react'
import { Box } from '@mui/material'
import { keyframes } from '@emotion/react'
import { arriveeEnAvant } from '../lib/viewTransition'
import { EASE } from '../styles/motion'
import { HEADER_HEIGHT, HAUT_BARRE } from '../components/AppHeader'
import { SPACE_BAS, space } from '../styles/tokens'
import { REBOND, useTirerActualiser } from './useTirerActualiser'
import ActualiserBarre from './ActualiserBarre'
import ZoneDefilement from './ZoneDefilement'
import GrandTitre from './GrandTitre'

// Arrivée en cascade (choix d'Alexis du 14 décembre 2026, E3) : sur une page ouverte
// vers l'avant, le grand titre puis chaque bloc montent de 10 px en fondu, 45 ms
// d'écart, les huit premiers ; rien au retour ni avec « Réduire les animations ».
// Elle part à la fin du glissement de page (300 ms) : les deux animations en même
// temps saccadaient sur iPhone.
const DEPART = 240
const monte = keyframes`from { opacity: 0; transform: translateY(10px); }`
const CASCADE = {
  // Un enfant fixe (bouton flottant) porte data-sans-cascade : une transformation sur
  // lui le décrocherait de l'écran pendant l'animation.
  '& > *:not([data-sans-cascade])': { animation: `${monte} 360ms ${EASE} backwards`, animationDelay: `${DEPART + 8 * 45}ms` },
  ...Object.fromEntries(Array.from({ length: 8 }, (_, i) => [`& > *:nth-of-type(${i + 1})`, { animationDelay: `${DEPART + i * 45}ms` }])),
  '@media (prefers-reduced-motion: reduce)': { '& > *': { animation: 'none' } },
}

/**
 * Page qui défile dans son propre conteneur, rebond gardé dedans : gouttière space-16,
 * colonne espacée de `gap` (12 par défaut), marge basse SPACE_BAS.
 * - Haut : sous les boutons de la barre du haut (HAUT_BARRE) plus 16 px, puis le grand
 *   titre de la page (GrandTitre, sauf `sansTitre`) ; `sansBarre` (Accueil) : l'inset
 *   haut plus 16 px. Le contenu défile jusqu'en haut de l'écran, sous les boutons.
 * - children : les groupes frères de la page, écartés par `gap`.
 * - bas : facultatif, la BarreBas de la page, posée en dernier enfant du conteneur
 *   qui défile (sa cale, la barre est fixe) ; le contenu garde alors 24 px sous lui au lieu de SPACE_BAS.
 * Montée juste après une BarreAttente `page`, elle arrive en fondu (150 ms).
 * - onActualiser : facultatif, tirer la page vers le bas depuis le haut l'actualise
 *   (promesse), seulement là où les données changent sans l'app (Tâches, Repas,
 *   dashboard Training) ; la page rebondit alors toujours, même courte ; `Indicateur` est le loader (ActualiserBarre par défaut), fixe à
 *   `hautActualiser` (sous la barre du haut par défaut).
 * - refZone : facultative, ref de plus sur la zone qui défile (position de défilement).
 */
const Page = ({
  sansBarre = false, sansTitre = false, gap = space[12], bas = null, children, sx,
  onActualiser = null, Indicateur = ActualiserBarre, hautActualiser, refZone,
}) => {
  // Lu une seule fois, au montage.
  const [cascade] = useState(arriveeEnAvant)
  const { brancher, etat } = useTirerActualiser({ actualiser: onActualiser, desactive: !onActualiser })
  const brancherZone = useCallback((el) => {
    brancher(el)
    refZone?.(el)
  }, [brancher, refZone])
  return (
    <>
    {onActualiser && (
      <Indicateur
        etat={etat}
        sx={{ position: 'fixed', zIndex: 1100, top: `calc(env(safe-area-inset-top, 0px) + ${hautActualiser ?? (sansBarre ? space[8] : `${HEADER_HEIGHT + 8}px`)})` }}
      />
    )}
    <ZoneDefilement ref={brancherZone}>
      <Box
        sx={{
          flex: '1 0 auto',
          // Avec le tirage, un pixel de plus que la zone : elle rebondit toujours, même courte.
          minHeight: onActualiser ? REBOND : undefined,
          display: 'flex',
          flexDirection: 'column',
          gap,
          px: space[16],
          pt: sansBarre ? `calc(env(safe-area-inset-top, 0px) + ${space[16]})` : `calc(${HAUT_BARRE} + ${space[16]})`,
          pb: bas ? space[24] : SPACE_BAS,
          ...(cascade ? CASCADE : null),
          ...sx,
        }}
      >
        {!sansBarre && !sansTitre && <GrandTitre sx={gap === 0 ? { mb: space[16] } : undefined} />}
        {children}
      </Box>
      {bas}
    </ZoneDefilement>
    </>
  )
}

export default Page
