import { useSyncExternalStore } from 'react'
import { Box } from '@mui/material'
import { radius } from '../styles/tokens'
import { DUREES } from '../lib/durees'
import BarreAttente from './BarreAttente'
import { useFinAttente } from './useFinAttente'

const LARGEUR = '160px'

/**
 * Loader du tirer pour actualiser du Cairn et de Tâches : pendant le tirage, une
 * barre de 160 px qui se remplit avec le doigt ; pendant l'actualisation, la
 * BarreAttente `section` de l'app. `etat` vient de useTirerActualiser ; `sx` place
 * la bande (par défaut en haut du parent positionné, centrée).
 */
const ActualiserBarre = ({ etat, sx }) => {
  const { tirage, enCours } = useSyncExternalStore(etat.abonner, etat.lire)
  const attente = useFinAttente(enCours)
  if (!attente.visible && tirage === 0) return null
  return (
    <Box aria-hidden={!attente.visible} sx={{
      position: 'absolute', top: 0, left: 0, right: 0, zIndex: 3, pointerEvents: 'none',
      display: 'flex', justifyContent: 'center', ...sx,
    }}>
      <Box sx={{ width: LARGEUR }}>
        {attente.visible ? (
          <BarreAttente place="section" phrase="Actualisation" duree={DUREES.chargementPage} {...attente} />
        ) : (
          <Box sx={{ height: '6px', borderRadius: radius.pill, bgcolor: 'track', overflow: 'hidden', opacity: Math.min(1, tirage * 2) }}>
            <Box sx={{ height: '100%', width: `${tirage * 100}%`, borderRadius: radius.pill, bgcolor: 'ink' }} />
          </Box>
        )}
      </Box>
    </Box>
  )
}

export default ActualiserBarre
