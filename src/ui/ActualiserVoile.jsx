import { useState, useSyncExternalStore } from 'react'
import { Box, Portal, Typography } from '@mui/material'
import { keyframes } from '@mui/material/styles'
import { veil } from '../styles/tokens'
import { DURATION, EASE } from '../styles/motion'
import { ChevronBas } from './Icones'
import { useFinAttente } from './useFinAttente'
import { useReduireAnimations } from './useReduireAnimations'

const fondu = keyframes`from { opacity: 0; } to { opacity: 1; }`
const monte = keyframes`from { opacity: 0; transform: scale(0.85); } to { opacity: 1; transform: none; }`

/**
 * Tirer pour actualiser, rendu commun (maquette E) :
 * - pendant le tirage, seulement une consigne à `sx` (en haut du parent positionné,
 *   centrée, par défaut) : flèche et « Tire pour actualiser », puis « Relâche pour
 *   actualiser » au seuil, flèche retournée ; elle apparaît avec le doigt ;
 * - une fois lâché, la liste remonte et un voile couvre tout l'écran (portail,
 *   zIndex 1240 : au-dessus des barres, sous le Message et les feuilles), avec
 *   `children` au centre, le loader de l'app, qui arrive en fondu et en grandissant ;
 *   le voile s'efface à la fin.
 * `attendreFin` : le voile reste jusqu'à la fin de la BarreAttente ; `children` est
 * alors une fonction qui reçoit l'attente de useFinAttente.
 * `etat` vient de useTirerActualiser.
 */
const ActualiserVoile = ({ etat, sx, attendreFin = false, children }) => {
  const { tirage, enCours } = useSyncExternalStore(etat.abonner, etat.lire)
  const reduire = useReduireAnimations()
  const attente = useFinAttente(enCours)
  const actif = attendreFin ? attente.visible : enCours
  // Fin : le voile reste monté le temps de son fondu.
  const [sortie, setSortie] = useState(false)
  const [avant, setAvant] = useState(actif)
  if (actif !== avant) {
    setAvant(actif)
    setSortie(!actif && !reduire)
  }
  const pret = tirage >= 1
  const visibilite = Math.max(0, Math.min(1, (tirage - 0.15) / 0.5))

  return (
    <>
      {tirage > 0 && !enCours && (
        <Box aria-hidden sx={{
          position: 'absolute', top: 0, left: 0, right: 0, zIndex: 3, pointerEvents: 'none',
          display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '6px',
          color: 'muted', opacity: visibilite, ...sx,
        }}>
          <ChevronBas taille={16} style={{
            transform: pret ? 'rotate(180deg)' : 'none',
            transition: reduire ? 'none' : `transform ${DURATION.press}ms ${EASE}`,
          }} />
          <Typography variant="legende" sx={{ fontWeight: 600, color: 'muted' }}>
            {pret ? 'Relâche pour actualiser' : 'Tire pour actualiser'}
          </Typography>
        </Box>
      )}
      {(actif || sortie) && (
        <Portal>
          <Box
            role="status"
            aria-label="Actualisation"
            onTransitionEnd={(e) => { if (e.target === e.currentTarget) setSortie(false) }}
            sx={{
              position: 'fixed', inset: 0, zIndex: 1240,
              bgcolor: (t) => veil(t.palette.mode),
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              opacity: actif ? 1 : 0,
              pointerEvents: actif ? 'auto' : 'none',
              transition: `opacity ${DURATION.close}ms ${EASE}`,
              animation: `${fondu} ${DURATION.open}ms ${EASE}`,
              '@media (prefers-reduced-motion: reduce)': { animation: 'none', transition: 'none' },
            }}
          >
            <Box sx={{
              animation: `${monte} ${DURATION.open}ms ${EASE}`,
              '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
            }}>
              {typeof children === 'function' ? children(attente) : children}
            </Box>
          </Box>
        </Portal>
      )}
    </>
  )
}

export default ActualiserVoile
