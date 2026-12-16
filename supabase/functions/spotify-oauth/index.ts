import "@supabase/functions-js/edge-runtime.d.ts"
import { createClient } from "@supabase/supabase-js"
import type { SupabaseClient } from "@supabase/supabase-js"
import { withCors } from "../_shared/cors.ts"
import { errorMessage, internalError } from "../_shared/http.ts"
import { requireModule } from "../_shared/access.ts"
import { AucuneConnexionError, getValidToken, RafraichissementEchoueError } from "../_shared/sources/connexions.ts"
import { cheminRetour, urlRetour } from "../_shared/sources/retour.ts"
import {
  lireProfil, MELOFLOW_RETOUR, SPOTIFY_API, SPOTIFY_REDIRECT_URI, SPOTIFY_TOKEN, urlAutorisation,
} from "../_shared/spotify/oauth.ts"

// Connexion du compte Spotify pour Meloflow : status, start, disconnect (module
// meloflow exigé) et callback public (Spotify y redirige le navigateur).

const PROVIDER = "spotify"
const STATE_TTL_MS = 10 * 60 * 1000

const json = (status: number, body: unknown) => Response.json(body, { status })

/** Retour vers Meloflow avec source=spotify et connexion=ok ou echec. */
const redirectToApp = (result: "ok" | "echec", returnPath?: string | null) =>
  new Response(null, {
    status: 302,
    headers: { Location: urlRetour(returnPath ?? MELOFLOW_RETOUR, PROVIDER, result) },
  })

// PKCE : crypto natif de Deno, sans dépendance (comme coros-oauth).

function base64url(bytes: Uint8Array): string {
  let bin = ""
  for (const b of bytes) bin += String.fromCharCode(b)
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")
}

/** 32 octets d'entropie : 43 caractères, dans les bornes PKCE (43 à 128). */
const randomUrlSafe = (bytes: number): string => base64url(crypto.getRandomValues(new Uint8Array(bytes)))

async function challengeFor(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))
  return base64url(new Uint8Array(digest))
}

function adminClient(): SupabaseClient {
  return createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!)
}

/** Vérifie le JWT porté par la requête. Retourne l'id utilisateur ou null. */
async function authenticate(req: Request): Promise<string | null> {
  const authHeader = req.headers.get("Authorization")
  if (!authHeader) return null
  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!,
    { global: { headers: { Authorization: authHeader } } },
  )
  const { data: { user }, error } = await supabase.auth.getUser()
  if (error || !user) return null
  return user.id
}

Deno.serve(withCors(async (req) => {
  const pathname = new URL(req.url).pathname

  if (req.method === "GET" && pathname.endsWith("/callback")) {
    try {
      return await handleCallback(req)
    } catch (err) {
      console.error("[spotify-oauth] callback uncaught:", errorMessage(err))
      return redirectToApp("echec")
    }
  }

  if (req.method === "POST") {
    try {
      return await handleAction(req)
    } catch (err) {
      return internalError("spotify-oauth", err)
    }
  }

  return json(404, { error: "Not found" })
}))

async function handleAction(req: Request): Promise<Response> {
  const userId = await authenticate(req)
  if (!userId) return json(401, { error: "Unauthorized" })

  const admin = adminClient()
  const refus = await requireModule(admin, userId, "meloflow")
  if (refus) return refus

  let body: Record<string, unknown>
  try {
    const parsed = await req.json()
    body = parsed && typeof parsed === "object" ? parsed as Record<string, unknown> : {}
  } catch (err) {
    console.error("[spotify-oauth] corps invalide:", errorMessage(err))
    return json(400, { error: "Corps de requête invalide." })
  }

  if (body.action === "status") return await handleStatus(admin, userId)
  if (body.action === "start") return await handleStart(admin, userId, body.retour)
  if (body.action === "disconnect") return await handleDisconnect(admin, userId)
  return json(400, { error: "Action inconnue" })
}

/**
 * État de la connexion, sans jamais renvoyer les jetons :
 * - absente : aucun compte Spotify relié ;
 * - expiree : le rafraîchissement échoue ou Spotify refuse le jeton (accès retiré,
 *   refresh token de plus de 6 mois) : il faut reconnecter ;
 * - refusee : jeton valide mais compte absent de la liste des utilisateurs de l'app
 *   dans le dashboard Spotify (palier Personal, 403) ;
 * - connectee : avec le profil, ou profil null si Spotify n'a pas répondu.
 */
async function handleStatus(admin: SupabaseClient, userId: string): Promise<Response> {
  let jeton: string
  try {
    jeton = await getValidToken(admin, userId, PROVIDER)
  } catch (err) {
    if (err instanceof AucuneConnexionError) return json(200, { etat: "absente" })
    if (err instanceof RafraichissementEchoueError) {
      console.error("[spotify-oauth] status:", err.message)
      return json(200, { etat: "expiree" })
    }
    console.error("[spotify-oauth] status:", errorMessage(err))
    return json(500, { error: "L'état de ta connexion Spotify n'a pas pu être lu." })
  }

  let res: Response
  try {
    res = await fetch(`${SPOTIFY_API}/me`, { headers: { Authorization: `Bearer ${jeton}` } })
  } catch (err) {
    console.error("[spotify-oauth] /me injoignable:", errorMessage(err))
    return json(200, { etat: "connectee", profil: null })
  }
  if (res.status === 401) return json(200, { etat: "expiree" })
  if (res.status === 403) return json(200, { etat: "refusee" })
  if (!res.ok) {
    console.error("[spotify-oauth] /me:", res.status)
    return json(200, { etat: "connectee", profil: null })
  }
  const profil = lireProfil(await res.json().catch(() => null))
  return json(200, { etat: "connectee", profil })
}

/** Prépare un couple state/verifier et renvoie l'URL d'autorisation Spotify. */
async function handleStart(admin: SupabaseClient, userId: string, retour: unknown): Promise<Response> {
  const clientId = Deno.env.get("SPOTIFY_CLIENT_ID")
  if (!clientId) {
    console.error("[spotify-oauth] SPOTIFY_CLIENT_ID manquant")
    return json(500, { error: "La connexion à Spotify n'a pas pu être préparée." })
  }

  // Purge opportuniste des états expirés.
  const cutoff = new Date(Date.now() - STATE_TTL_MS).toISOString()
  const { error: purgeError } = await admin.from("spotify_oauth_state").delete().lt("created_at", cutoff)
  if (purgeError) console.error("[spotify-oauth] purge error:", purgeError.message)

  const verifier = randomUrlSafe(32)
  const state = randomUrlSafe(32)
  const codeChallenge = await challengeFor(verifier)
  const returnPath = retour === undefined ? MELOFLOW_RETOUR : cheminRetour(retour)

  const { error: insertError } = await admin
    .from("spotify_oauth_state")
    .insert({ state, code_verifier: verifier, user_id: userId, return_path: returnPath })
  if (insertError) {
    console.error("[spotify-oauth] state insert error:", insertError.message)
    return json(500, { error: "La connexion à Spotify n'a pas pu être préparée." })
  }

  return json(200, { url: urlAutorisation(clientId, state, codeChallenge) })
}

/**
 * Déconnexion locale : suppression des jetons. Spotify n'a pas d'endpoint de
 * révocation ; l'accès se retire aussi depuis le compte Spotify (Applications).
 */
async function handleDisconnect(admin: SupabaseClient, userId: string): Promise<Response> {
  const { error } = await admin.from("source_connections").delete().eq("user_id", userId).eq("provider", PROVIDER)
  if (error) {
    console.error("[spotify-oauth] disconnect delete error:", error.code, error.message)
    return json(500, { error: "Spotify n'a pas pu être déconnecté." })
  }
  const { error: stateError } = await admin.from("spotify_oauth_state").delete().eq("user_id", userId)
  if (stateError) console.error("[spotify-oauth] disconnect state cleanup error:", stateError.message)
  return json(200, { deconnectee: true })
}

/** Retour d'autorisation Spotify : échange du code contre les jetons. */
async function handleCallback(req: Request): Promise<Response> {
  const url = new URL(req.url)
  const code = url.searchParams.get("code")
  const state = url.searchParams.get("state")
  const oauthError = url.searchParams.get("error")

  if (oauthError) {
    // access_denied quand l'utilisateur refuse : texte de Spotify journalisé, jamais renvoyé.
    console.error("[spotify-oauth] callback error param:", oauthError.slice(0, 100))
    return redirectToApp("echec")
  }
  if (!code || !state) {
    console.error("[spotify-oauth] callback: code ou state manquant")
    return redirectToApp("echec")
  }

  const admin = adminClient()

  // State à usage unique : lu puis supprimé tout de suite, valide ou non.
  const { data: stateRow, error: stateError } = await admin
    .from("spotify_oauth_state")
    .select("code_verifier, user_id, created_at, return_path")
    .eq("state", state)
    .maybeSingle()
  await admin.from("spotify_oauth_state").delete().eq("state", state)

  if (stateError) {
    console.error("[spotify-oauth] state query error:", stateError.message)
    return redirectToApp("echec")
  }
  if (!stateRow) {
    console.error("[spotify-oauth] state inconnu")
    return redirectToApp("echec")
  }
  if (Date.now() - new Date(stateRow.created_at).getTime() > STATE_TTL_MS) {
    console.error("[spotify-oauth] state expire")
    return redirectToApp("echec", stateRow.return_path)
  }

  const clientId = Deno.env.get("SPOTIFY_CLIENT_ID")
  if (!clientId) {
    console.error("[spotify-oauth] SPOTIFY_CLIENT_ID manquant")
    return redirectToApp("echec", stateRow.return_path)
  }

  const tokenRes = await fetch(SPOTIFY_TOKEN, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: SPOTIFY_REDIRECT_URI,
      client_id: clientId,
      code_verifier: stateRow.code_verifier,
    }).toString(),
  })

  if (!tokenRes.ok) {
    const detail = await tokenRes.text().catch(() => "")
    console.error("[spotify-oauth] token exchange failed:", tokenRes.status, detail.slice(0, 300))
    return redirectToApp("echec", stateRow.return_path)
  }

  const tokens = await tokenRes.json().catch(() => null) as
    | { access_token?: string; refresh_token?: string; expires_in?: number }
    | null
  if (!tokens?.access_token || !tokens.refresh_token) {
    console.error("[spotify-oauth] réponse token incomplète")
    return redirectToApp("echec", stateRow.return_path)
  }

  const expiresIn = typeof tokens.expires_in === "number" ? tokens.expires_in : 0
  const { error: upsertError } = await admin
    .from("source_connections")
    .upsert({
      user_id: stateRow.user_id,
      provider: PROVIDER,
      access_token: tokens.access_token,
      refresh_token: tokens.refresh_token,
      expires_at: new Date(Date.now() + expiresIn * 1000).toISOString(),
    }, { onConflict: "user_id,provider" })

  if (upsertError) {
    console.error("[spotify-oauth] token upsert error:", upsertError.message)
    return redirectToApp("echec", stateRow.return_path)
  }

  return redirectToApp("ok", stateRow.return_path)
}
