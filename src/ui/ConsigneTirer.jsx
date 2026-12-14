import { useSyncExternalStore } from 'react'
import { DURATION, EASE } from '../styles/motion'
import { ChevronBas } from './Icones'
import { useReduireAnimations } from './useReduireAnimations'
import Boite from './Boite'
import Texte from './Texte'

/**
 * Consigne du tirer pour actualiser, pendant le tirage seulement (maquette E) : flèche
 * et « Tire pour actualiser », puis « Relâche pour actualiser » au seuil, flèche
 * retournée ; elle apparaît avec le doigt. À `sx` (en haut du parent positionné,
 * centrée, par défaut). `etat` vient de useTirerActualiser.
 */
const ConsigneTirer = ({ etat, sx }) => {
  const { tirage, enCours } = useSyncExternalStore(etat.abonner, etat.lire)
  const reduire = useReduireAnimations()
  if (tirage <= 0 || enCours) return null
  const pret = tirage >= 1
  const visibilite = Math.max(0, Math.min(1, (tirage - 0.15) / 0.5))
  return (
    <Boite aria-hidden sx={{
      position: 'absolute', top: 0, left: 0, right: 0, zIndex: 3, pointerEvents: 'none',
      display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '6px',
      color: 'muted', opacity: visibilite, ...sx,
    }}>
      <ChevronBas taille={16} style={{
        transform: pret ? 'rotate(180deg)' : 'none',
        transition: reduire ? 'none' : `transform ${DURATION.press}ms ${EASE}`,
      }} />
      <Texte variant="legende" sx={{ fontWeight: 600, color: 'muted' }}>
        {pret ? 'Relâche pour actualiser' : 'Tire pour actualiser'}
      </Texte>
    </Boite>
  )
}

export default ConsigneTirer
