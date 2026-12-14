import { useSyncExternalStore } from 'react'
import { HAUTEUR_BARRE_HAUT } from './barreHaut'
import { DUREES } from '../lib/durees'
import BarreAttente from './BarreAttente'
import ConsigneTirer from './ConsigneTirer'
import { useFinAttente } from './useFinAttente'
import Boite from './Boite'
import Portail from './Portail'

/**
 * Tirer pour actualiser du Cairn et de Tâches : consigne pendant le tirage (à `sx`),
 * puis, lâché, la barre fine de l'app juste sous la barre du haut, sans voile : la
 * liste reste lisible. Elle apparaît tout de suite (le geste attend une réponse) et
 * reste au moins le temps minimal de la BarreAttente. `etat` vient de useTirerActualiser.
 */
const ActualiserBarre = ({ etat, sx }) => {
  const { enCours } = useSyncExternalStore(etat.abonner, etat.lire)
  const attente = useFinAttente(enCours)
  return (
    <>
      <ConsigneTirer etat={etat} sx={sx} />
      {attente.visible && (
        <Portail>
          <Boite
            role="status"
            aria-label="Actualisation"
            sx={{
              position: 'fixed', zIndex: 1100, left: '50%', transform: 'translateX(-50%)', width: '160px',
              top: `calc(env(safe-area-inset-top, 0px) + ${HAUTEUR_BARRE_HAUT}px + 1px)`, pointerEvents: 'none',
            }}
          >
            <BarreAttente place="section" phrase="Actualisation" duree={DUREES.chargementPage} immediat {...attente} />
          </Boite>
        </Portail>
      )}
    </>
  )
}

export default ActualiserBarre
