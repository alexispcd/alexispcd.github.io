import { callFunction } from '../lib/functions'
import { lireStatut } from './connexion'
import { lireCollecte, lireMoods, lirePlaylists } from './collecteApi'
import { chargerStats, periodeMemorisee } from './statsCharge'
import { prechargerImages } from './images'

// Appels de Meloflow à l'Edge Function spotify-oauth. Les jetons Spotify restent
// côté serveur (source_connections) : le navigateur ne les voit jamais.

const FONCTION = 'spotify-oauth'

/** État de la connexion Spotify : { etat, profil }. Lève une erreur si la réponse est illisible. */
export const lireConnexion = async () => {
  const statut = lireStatut(await callFunction(FONCTION, { action: 'status' }))
  if (!statut) throw new Error('État de la connexion Spotify illisible')
  return statut
}

/**
 * Tout ce que montrent les onglets : { statut, collecte, stats, playlists, moods }
 * ou { erreur }. Ne lève jamais. Un échec de la collecte, des statistiques ou des
 * playlists les laisse à null sans bloquer les onglets.
 */
export const lireAccueil = () => Promise.all([
  lireConnexion(),
  lireCollecte().catch((err) => {
    console.error('[meloflow] collecte :', err)
    return null
  }),
  chargerStats(periodeMemorisee()),
  lirePlaylists().catch((err) => {
    console.error('[meloflow] playlists :', err)
    return null
  }),
  lireMoods().catch((err) => {
    console.error('[meloflow] moods :', err)
    return null
  }),
]).then(
  async ([statut, collecte, stats, playlists, moods]) => {
    // Photo du profil et pochettes des playlists, attendues comme celles des tops.
    await prechargerImages([
      statut.profil?.image,
      ...[...(playlists ?? []), ...(moods ?? [])].flatMap((p) => p.pochettes ?? []).slice(0, 12),
    ])
    return { statut, collecte, stats, playlists, moods }
  },
  (erreur) => ({ erreur }),
)

// Lecture lancée avec les droits, sous la barre d'ouverture, puis reprise une seule
// fois par l'accueil. Un échec est gardé : l'accueil le montre, l'ouverture continue.
let prechargement = null

/** Lance la lecture de l'accueil. Ne lève jamais. */
export const prechargerConnexion = () => {
  const lecture = lireAccueil()
  prechargement = lecture
  return lecture
}

/** Résultat du préchargement ({ statut } ou { erreur }), une seule fois, sinon null. */
export const reprendreConnexion = () => {
  const lecture = prechargement
  prechargement = null
  return lecture
}

/**
 * Lance l'autorisation : la fonction prépare le state et renvoie l'adresse de
 * Spotify, puis le navigateur y part. Retour sur /meloflow/ avec
 * ?source=spotify&connexion=ok|echec.
 */
export const connecterSpotify = async () => {
  const { url } = await callFunction(FONCTION, { action: 'start', retour: '/meloflow/' })
  if (typeof url !== 'string' || !url.startsWith('https://accounts.spotify.com/')) {
    throw new Error('Adresse d\'autorisation Spotify absente')
  }
  window.location.href = url
}

/** Déconnexion locale : les jetons sont supprimés, le compte Spotify n'est pas modifié. */
export const deconnecterSpotify = () => callFunction(FONCTION, { action: 'disconnect' })
