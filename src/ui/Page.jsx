import { useState } from 'react'
import { Box } from '@mui/material'
import { keyframes } from '@emotion/react'
import { HEADER_HEIGHT } from '../components/AppHeader'
import { SPACE_BAS, space } from '../styles/tokens'
import { DURATION, EASE } from '../styles/motion'
import { sansMouvement } from './appui'
import { consommerFinChargement } from './finChargement'
import { useTirerActualiser } from './useTirerActualiser'
import ActualiserBarre from './ActualiserBarre'

const fondu = keyframes`from { opacity: 0; } to { opacity: 1; }`

/**
 * Page qui défile dans son propre conteneur, rebond gardé dedans : gouttière space-16,
 * colonne espacée de `gap` (12 par défaut), marge basse SPACE_BAS.
 * - Haut : sous la barre du haut (48 px) plus 8 px ; `sansBarre` (Accueil) : 16 px.
 * - children : les groupes frères de la page, écartés par `gap`.
 * - bas : facultatif, la BarreBas de la page, posée en dernier enfant du conteneur
 *   qui défile (sa cale, la barre est fixe) ; le contenu garde alors 24 px sous lui au lieu de SPACE_BAS.
 * Montée juste après une BarreAttente `page`, elle arrive en fondu (150 ms).
 * - onActualiser : facultatif, tirer la page vers le bas depuis le haut l'actualise
 *   (promesse) ; `Indicateur` est le loader (ActualiserBarre par défaut), fixe à
 *   `hautActualiser` (sous la barre du haut par défaut).
 */
const Page = ({
  sansBarre = false, gap = space[12], bas = null, children, sx,
  onActualiser = null, Indicateur = ActualiserBarre, hautActualiser,
}) => {
  // Lu une seule fois, au montage.
  const [apresChargement] = useState(consommerFinChargement)
  const { brancher, etat } = useTirerActualiser({ actualiser: onActualiser, desactive: !onActualiser })
  return (
    <>
    {onActualiser && (
      <Indicateur
        etat={etat}
        sx={{ position: 'fixed', zIndex: 1100, top: hautActualiser ?? (sansBarre ? space[8] : `${HEADER_HEIGHT + 8}px`) }}
      />
    )}
    <Box ref={brancher} sx={{
      height: '100%', overflowY: 'auto', overscrollBehavior: 'contain', display: 'flex', flexDirection: 'column',
      animation: apresChargement ? `${fondu} ${DURATION.fade}ms ${EASE}` : undefined,
      ...sansMouvement(),
    }}>
      <Box
        sx={{
          flex: '1 0 auto',
          display: 'flex',
          flexDirection: 'column',
          gap,
          px: space[16],
          pt: sansBarre ? space[16] : `calc(${HEADER_HEIGHT}px + ${space[8]})`,
          pb: bas ? space[24] : SPACE_BAS,
          ...sx,
        }}
      >
        {children}
      </Box>
      {bas}
    </Box>
    </>
  )
}

export default Page
