import { getAujourdhui } from '../../lib/training'
import { getBands, getDoneSessions, getPendingSession, getProfile } from '../../lib/renfo'
import { suggestionDe } from '../renfo/suggestion'

// Dernières données du bloc « Aujourd'hui », gardées le temps de la session de l'app :
// revenir sur l'Accueil les montre tout de suite, puis les relit sans barre. À
// l'ouverture de l'app, elles sont lues sous la FullScreenLoader (prechargerAujourdhui,
// appelé par App) : l'Accueil arrive rempli.
let dernieres = null

// Lues il y a moins que ça : le bloc ne les relit pas à son arrivée.
const FRAICHEUR_MS = 5000

const chargerRenfo = async () => {
  const [profile, bands, done, pending] = await Promise.all([
    getProfile(), getBands(), getDoneSessions(), getPendingSession(),
  ])
  return { profile, bands, done, pending, suggestion: suggestionDe({ profile, bands, done }) }
}

export const cleAujourdhui = ({ userId, training, renfo }) => `${userId}:${training}:${renfo}`

// Course et Renfo en parallèle ; un échec de Renfo retire seulement la bande.
const lire = ({ training, renfo }) => Promise.all([
  training ? getAujourdhui() : null,
  renfo
    ? chargerRenfo().catch((e) => {
      console.error('[accueil] Renfo :', e)
      return null
    })
    : null,
]).then(([course, renfoDonnees]) => ({ course, renfo: renfoDonnees }))

/** Lit les données du bloc et les garde comme dernières données. */
export const chargerAujourdhui = async (params) => {
  const donnees = await lire(params)
  dernieres = { cle: cleAujourdhui(params), donnees, a: Date.now() }
  return donnees
}

/** Dernières données lues pour ce compte et ces modules, ou null. */
export const dernieresAujourdhui = (params) =>
  (dernieres?.cle === cleAujourdhui(params) ? dernieres.donnees : null)

/** Vrai si les dernières données de ce compte viennent d'être lues (préchargement). */
export const aujourdhuiToutJusteLu = (params) =>
  dernieres?.cle === cleAujourdhui(params) && Date.now() - dernieres.a < FRAICHEUR_MS
