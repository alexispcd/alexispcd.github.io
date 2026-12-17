import { lireStatsBrutes } from './collecteApi'
import { aujourdhuiParis, lireStats, periodeCourante } from './stats'

// Période choisie sur l'accueil, gardée le temps de la session de l'app : la liste
// « Tout voir » et le retour à l'accueil la retrouvent.
let periode = null

/** Période en cours (le mois en cours au premier affichage). */
export const periodeMemorisee = () => periode ?? periodeCourante('mois', aujourdhuiParis())

export const memoriserPeriode = (p) => { periode = p }

/** Statistiques lisibles d'une période, ou null si la lecture échoue. Ne lève jamais. */
export const chargerStats = (p) => lireStatsBrutes(p).then(
  (brut) => {
    const stats = lireStats(brut)
    if (!stats) console.error('[meloflow] stats illisibles')
    return stats
  },
  (err) => {
    console.error('[meloflow] stats :', err)
    return null
  },
)
