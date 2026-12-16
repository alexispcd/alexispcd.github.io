// Connexion Spotify de Meloflow (Edge Function spotify-oauth). Module pur, testé.
// Flux Authorization Code avec PKCE, client public : aucun secret. Les jetons
// vivent dans source_connections (provider 'spotify'), jamais dans le navigateur.

export const SPOTIFY_AUTHORIZE = "https://accounts.spotify.com/authorize"
export const SPOTIFY_TOKEN = "https://accounts.spotify.com/api/token"
export const SPOTIFY_API = "https://api.spotify.com/v1"
export const SPOTIFY_REDIRECT_URI = "https://fdijofhfrtsipsjxinbo.supabase.co/functions/v1/spotify-oauth/callback"

/**
 * Client ID de l'app Spotify d'Alexis (dashboard Spotify for Developers). Ce n'est
 * pas un secret : il figure en clair dans l'adresse d'autorisation. Client public
 * PKCE, aucun Client secret n'est utilisé.
 */
export const SPOTIFY_CLIENT_ID = "3acdcc4d613d4b0babf316734bfcd9aa"

/** Chemin de Meloflow où revenir après l'autorisation, par défaut. */
export const MELOFLOW_RETOUR = "/meloflow/"

/**
 * Droits demandés une fois pour toutes les étapes de Meloflow, pour ne pas devoir
 * reconnecter le compte à chaque lot : écoutes récentes et tops (statistiques),
 * titres likés, lecture et écriture des playlists et de leur image (créateur).
 */
export const SPOTIFY_SCOPES = [
  "user-read-recently-played",
  "user-top-read",
  "user-library-read",
  "playlist-read-private",
  "playlist-modify-private",
  "playlist-modify-public",
  "ugc-image-upload",
] as const

/** URL d'autorisation Spotify pour ce state et ce code_challenge (S256). */
export const urlAutorisation = (clientId: string, state: string, codeChallenge: string): string => {
  const params = new URLSearchParams({
    response_type: "code",
    client_id: clientId,
    redirect_uri: SPOTIFY_REDIRECT_URI,
    scope: SPOTIFY_SCOPES.join(" "),
    state,
    code_challenge_method: "S256",
    code_challenge: codeChallenge,
  })
  return `${SPOTIFY_AUTHORIZE}?${params.toString()}`
}

export interface ProfilSpotify {
  nom: string
  image: string | null
}

/**
 * Profil affiché par Meloflow, tiré de GET /me : nom affiché (l'identifiant à
 * défaut) et la plus grande image en https. null si la réponse est illisible.
 */
export const lireProfil = (brut: unknown): ProfilSpotify | null => {
  if (!brut || typeof brut !== "object") return null
  const me = brut as { display_name?: unknown; id?: unknown; images?: unknown }
  const nom = typeof me.display_name === "string" && me.display_name.trim()
    ? me.display_name.trim()
    : typeof me.id === "string" ? me.id : null
  if (!nom) return null
  const images = Array.isArray(me.images) ? me.images : []
  const urls = images
    .filter((i): i is { url: string; width?: number } =>
      Boolean(i) && typeof i.url === "string" && i.url.startsWith("https://"))
    .sort((a, b) => (b.width ?? 0) - (a.width ?? 0))
  return { nom, image: urls[0]?.url ?? null }
}
