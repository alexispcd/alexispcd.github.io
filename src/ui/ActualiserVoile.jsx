import { useState, useSyncExternalStore } from 'react'
import { keyframes } from '@emotion/react'
import { veil } from '../styles/tokens'
import { DURATION, EASE } from '../styles/motion'
import ConsigneTirer from './ConsigneTirer'
import { useReduireAnimations } from './useReduireAnimations'
import Boite from './Boite'
import Portail from './Portail'

const fondu = keyframes`from { opacity: 0; } to { opacity: 1; }`
const monte = keyframes`from { opacity: 0; transform: scale(0.85); } to { opacity: 1; transform: none; }`

/**
 * Tirer pour actualiser avec le loader propre d'une PWA (Repas : la tuile cloche) :
 * - pendant le tirage, la consigne commune (ConsigneTirer, à `sx`) ;
 * - une fois lâché, la liste remonte et un voile couvre tout l'écran (portail,
 *   zIndex 1240 : au-dessus des barres, sous le Message et les feuilles), avec
 *   `children` au centre, qui arrive en fondu et en grandissant ; le voile s'efface
 *   à la fin.
 * Le Cairn et Tâches utilisent ActualiserBarre (barre fine, sans voile).
 * `etat` vient de useTirerActualiser.
 */
const ActualiserVoile = ({ etat, sx, children }) => {
  const { enCours } = useSyncExternalStore(etat.abonner, etat.lire)
  const reduire = useReduireAnimations()
  // Fin : le voile reste monté le temps de son fondu.
  const [sortie, setSortie] = useState(false)
  const [avant, setAvant] = useState(enCours)
  if (enCours !== avant) {
    setAvant(enCours)
    setSortie(!enCours && !reduire)
  }

  return (
    <>
      <ConsigneTirer etat={etat} sx={sx} />
      {(enCours || sortie) && (
        <Portail>
          <Boite
            role="status"
            aria-label="Actualisation"
            onTransitionEnd={(e) => { if (e.target === e.currentTarget) setSortie(false) }}
            sx={{
              position: 'fixed', inset: 0, zIndex: 1240,
              bgcolor: (t) => veil(t.palette.mode),
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              opacity: enCours ? 1 : 0,
              pointerEvents: enCours ? 'auto' : 'none',
              transition: `opacity ${DURATION.close}ms ${EASE}`,
              animation: `${fondu} ${DURATION.open}ms ${EASE}`,
              '@media (prefers-reduced-motion: reduce)': { animation: 'none', transition: 'none' },
            }}
          >
            <Boite sx={{
              animation: `${monte} ${DURATION.open}ms ${EASE}`,
              '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
            }}>
              {children}
            </Boite>
          </Boite>
        </Portail>
      )}
    </>
  )
}

export default ActualiserVoile
