import { useRef, useState } from 'react'
import { useAppNavigate } from '../hooks/useAppNavigate'
import Onglet from './Onglet'
import CarteSpotify from './CarteSpotify'
import Stats from './Stats'
import { majMagasin } from './magasin'
import { aujourdhuiParis } from './stats'
import { chargerStats, memoriserPeriode, periodeMemorisee } from './statsCharge'

/**
 * Onglet Stats (lot M2, variante A) : période Mois, Année ou Tout, bandeau, tops,
 * temps et carte de chaleur. Sans compte Spotify utilisable : la carte qui débloque.
 */
const OngletStats = () => {
  const navigate = useAppNavigate()
  const [periode, setPeriode] = useState(periodeMemorisee)
  const [enCours, setEnCours] = useState(false)
  const lecture = useRef(0)

  // Statistiques d'une autre période : l'ancienne reste affichée, estompée, jusqu'à
  // la réponse ; seule la dernière demande compte.
  const changerPeriode = async (p) => {
    setPeriode(p)
    memoriserPeriode(p)
    const numero = ++lecture.current
    setEnCours(true)
    const stats = await chargerStats(p)
    if (numero !== lecture.current) return
    setEnCours(false)
    majMagasin({ stats })
  }

  return (
    <Onglet titre="Stats">
      {({ statut, stats }) => (statut.etat !== 'connectee' ? <CarteSpotify etat={statut.etat} /> : (
        <Stats
          stats={stats}
          periode={periode}
          aujourdhui={aujourdhuiParis()}
          premiere={stats?.premiere ?? null}
          onPeriode={changerPeriode}
          onToutVoir={(quoi) => navigate(`/tops/${quoi}`, { direction: 'forward' })}
          enCours={enCours}
          onReessayer={() => changerPeriode(periode)}
        />
      ))}
    </Onglet>
  )
}

export default OngletStats
