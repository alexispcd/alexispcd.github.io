import { lireStatsBrutes } from './collecteApi'
import { aujourdhuiParis, lireStats, periodeCourante } from './stats'
import { prechargerImages } from './images'

// Période choisie sur l'accueil, gardée le temps de la session de l'app : la liste
// « Tout voir » et le retour à l'accueil la retrouvent.
let periode = null

/** Période en cours (le mois en cours au premier affichage). */
export const periodeMemorisee = () => periode ?? periodeCourante('mois', aujourdhuiParis())

export const memoriserPeriode = (p) => { periode = p }

/**
 * Statistiques lisibles d'une période, ou null si la lecture échoue. Ne lève jamais.
 * Les pochettes et photos des tops sont chargées avant (2 s au plus).
 */
export const chargerStats = (p) => lireStatsBrutes(p).then(
  async (brut) => {
    const stats = lireStats(brut)
    if (!stats) console.error('[meloflow] stats illisibles')
    else await prechargerImages([...stats.topTitres.slice(0, 5), ...stats.topArtistes.slice(0, 5)].map((x) => x.image))
    return stats
  },
  (err) => {
    console.error('[meloflow] stats :', err)
    return null
  },
)
