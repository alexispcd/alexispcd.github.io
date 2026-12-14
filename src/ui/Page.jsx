import { useCallback } from 'react'
import { Box } from '@mui/material'
import { HEADER_HEIGHT, HAUT_BARRE } from '../components/AppHeader'
import { SPACE_BAS, space } from '../styles/tokens'
import { REBOND, useTirerActualiser } from './useTirerActualiser'
import ActualiserBarre from './ActualiserBarre'
import ZoneDefilement from './ZoneDefilement'
import GrandTitre from './GrandTitre'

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
