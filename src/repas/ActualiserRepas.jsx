import { useState, useSyncExternalStore } from 'react'
import { Box } from '@mui/material'
import { DURATION, EASE } from '../styles/motion'
import TuileCloche from './TuileCloche'

const TAILLE = 40

/**
 * Loader du tirer pour actualiser de Repas : la tuile et la cloche de l'ouverture de
 * l'app en petit (40 px). Elle grandit et apparaît avec le doigt, reste pendant
 * l'actualisation, puis s'efface. `etat` vient de useTirerActualiser ; `sx` place la
 * bande (par défaut en haut du parent positionné, centrée).
 */
const ActualiserRepas = ({ etat, sx }) => {
  const { tirage, enCours } = useSyncExternalStore(etat.abonner, etat.lire)
  const part = enCours ? 1 : tirage
  // Fin de l'actualisation : la tuile reste montée le temps de son fondu.
  const [sortie, setSortie] = useState(false)
  const [avant, setAvant] = useState(enCours)
  if (enCours !== avant) {
    setAvant(enCours)
    setSortie(!enCours)
  }
  return (
    <Box
      role={enCours ? 'status' : undefined}
      aria-label={enCours ? 'Actualisation' : undefined}
      aria-hidden={!enCours}
      sx={{
        position: 'absolute', top: 0, left: 0, right: 0, zIndex: 3, pointerEvents: 'none',
        display: 'flex', justifyContent: 'center', ...sx,
      }}
    >
      <Box onTransitionEnd={() => setSortie(false)} sx={{
        opacity: part, transform: `scale(${0.6 + 0.4 * part})`,
        // Suivi direct du doigt pendant le tirage, fondu à la fin.
        transition: tirage > 0 && !enCours ? 'none' : `opacity ${DURATION.fade}ms ${EASE}, transform ${DURATION.fade}ms ${EASE}`,
        '@media (prefers-reduced-motion: reduce)': { transform: 'none' },
      }}>
        {(part > 0 || sortie) && <TuileCloche taille={TAILLE} />}
      </Box>
    </Box>
  )
}

export default ActualiserRepas
