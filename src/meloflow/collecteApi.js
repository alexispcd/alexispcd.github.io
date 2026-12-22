import supabase from '../lib/supabase'
import { callFunction } from '../lib/functions'

// Données de la collecte de Meloflow : lecture directe des tables (chaque compte ne
// voit que ses lignes) et appels à l'Edge Function meloflow.

const FONCTION = 'meloflow'

const verifier = ({ error, ...reste }) => {
  if (error) throw error
  return reste
}

/** { ecoutes, premiere, likes, synchroLe, erreur, luLe } du compte connecté (luLe : instant de la lecture, en ms). */
export const lireCollecte = async () => {
  const [ecoutes, premiere, likes, sync] = await Promise.all([
    supabase.from('meloflow_plays').select('*', { count: 'exact', head: true }),
    supabase.from('meloflow_plays').select('ecoute_le').order('ecoute_le', { ascending: true }).limit(1),
    supabase.from('meloflow_likes').select('*', { count: 'exact', head: true }),
    supabase.from('meloflow_sync').select('synchro_le, erreur').maybeSingle(),
  ].map((p) => p.then(verifier)))
  return {
    ecoutes: ecoutes.count ?? 0,
    premiere: premiere.data?.[0]?.ecoute_le ?? null,
    likes: likes.count ?? 0,
    synchroLe: sync.data?.synchro_le ?? null,
    erreur: sync.data?.erreur ?? null,
    luLe: Date.now(),
  }
}

/**
 * Collecte tout de suite : écoutes récentes, likes et titres à compléter. Un échec
 * raconté par la fonction (« La connexion à Spotify a expiré. ») lève une erreur
 * `lisible` : son message est écrit pour l'écran, contrairement aux autres.
 */
export const synchroniser = async () => {
  const r = await callFunction(FONCTION, { action: 'synchroniser' })
  if (r?.etat === 'erreur') {
    throw Object.assign(new Error(r.erreur || 'La collecte n\'a pas abouti.'), { lisible: true })
  }
  return r
}

/** Envoie un paquet d'écoutes de l'export : { recues, ajoutees }. */
export const importerPaquet = (ecoutes) => callFunction(FONCTION, { action: 'importer', ecoutes })

/** Statistiques d'une période ({ type, debut }), lues par meloflow_stats : réponse brute. */
export const lireStatsBrutes = async ({ type, debut }) => {
  const { data, error } = await supabase.rpc('meloflow_stats', { p_type: type, p_debut: debut })
  if (error) throw error
  return data
}

/** Candidats de la playlist d'un mois (« AAAA-MM-01 »), lus par meloflow_candidats : réponse brute. */
export const lireCandidatsBruts = async (mois) => {
  const { data, error } = await supabase.rpc('meloflow_candidats', { p_mois: mois })
  if (error) throw error
  return data
}

/** Avancement des genres et des BPM (lot M4), lu par meloflow_enrichissement : réponse brute. */
export const lireEnrichissementBrut = async () => {
  const { data, error } = await supabase.rpc('meloflow_enrichissement')
  if (error) throw error
  return data
}

/** Playlists créées, de la plus récente à la plus ancienne. */
export const lirePlaylists = async () => {
  const { data, error } = await supabase
    .from('meloflow_playlists')
    .select('mois, spotify_id, nom, titres, pochettes, maj_le')
    .order('mois', { ascending: false })
  if (error) throw error
  return data ?? []
}

/**
 * Crée ou met à jour sur Spotify la playlist d'un mois :
 * { mois, titres, pochettes, reglages, image } -> { spotify_id, nom, titres, cree }.
 */
export const creerPlaylist = (demande) => callFunction(FONCTION, { action: 'playlist', ...demande })

/** Réserve de titres du compte pour les moods, lue par meloflow_reserve : réponse brute. */
export const lireReserveBrute = async () => {
  const { data, error } = await supabase.rpc('meloflow_reserve')
  if (error) throw error
  return data
}

/** Playlists de mood créées, de la plus récemment mise à jour à la plus ancienne. */
export const lireMoods = async () => {
  const { data, error } = await supabase
    .from('meloflow_moods')
    .select('mood, spotify_id, nom, titres, pochettes, reglages, maj_le')
    .order('maj_le', { ascending: false })
  if (error) throw error
  return data ?? []
}

/**
 * Crée ou met à jour sur Spotify la playlist d'un mood :
 * { mood, titres, pochettes, reglages, image } -> { spotify_id, nom, titres, cree }.
 */
export const creerPlaylistMood = (demande) => callFunction(FONCTION, { action: 'mood', ...demande })

/** Classement d'un titre modifié ou validé à la main (le compte connecté) : { energie, moods, moments, genres }. */
export const modifierTitre = async (id, { energie, moods, moments, genres }) => {
  const { error } = await supabase.rpc('meloflow_modifier_titre', {
    p_track_id: id, p_energie: energie, p_moods: moods, p_moments: moments, p_genres: genres,
  })
  if (error) throw error
}
