import "@supabase/functions-js/edge-runtime.d.ts"
import { createClient } from "@supabase/supabase-js"
import type { SupabaseClient } from "@supabase/supabase-js"
import { withCors } from "../_shared/cors.ts"
import { errorMessage, internalError } from "../_shared/http.ts"
import { loadAccess, hasModule, requireModule } from "../_shared/access.ts"
import { AucuneConnexionError, getValidToken, RafraichissementEchoueError } from "../_shared/sources/connexions.ts"
import { SPOTIFY_API } from "../_shared/spotify/oauth.ts"
import { anthropicStructure } from "../_shared/anthropic.ts"
import {
  descriptionMood, descriptionPlaylist, idPlaylist, isrcValide, lireArtistes, lireBpmDeezer, lirePageLikes,
  lireRecentes, lireTitres, lireVolumeDeezer, nomPlaylist, nomPlaylistMood, type Titre, validerImport, validerPlaylist, validerPlaylistMood,
} from "../_shared/meloflow/donnees.ts"
import {
  CONSIGNE, coutDollars, lireClassements, messageLot, MODELE_CLASSEMENT, SCHEMA, type TitreAClasser,
} from "../_shared/meloflow/classement.ts"

// Collecte de Meloflow (lot M1), playlist du mois (lot M3) et enrichissement
// (lot M4). Entrées :
// - cron (service role, toutes les 30 minutes) : action `collecte`, chaque compte
//   qui a le module et une connexion Spotify ; action `enrichir`, BPM et volume
//   de Deezer et classement des titres par un modèle, communs à tous les comptes ;
// - app : `synchroniser` (le compte connecté, tout de suite), `importer`
//   (un paquet d'écoutes de l'export, lu dans le navigateur), `playlist`
//   (crée ou met à jour sur Spotify la playlist d'un mois) et `mood` (celle d'un mood).

const TAG = "meloflow"
const PROVIDER = "spotify"
/** Relecture complète des likes (pour voir ceux retirés) au plus une fois par jour. */
const LIKES_COMPLETS_MS = 24 * 60 * 60 * 1000
/** Titres complétés par GET /tracks à chaque synchro, 50 par appel. */
const ENRICHIR_MAX = 500
/** Artistes complétés par GET /artists à chaque synchro, 50 par appel. */
const ARTISTES_MAX = 500
/** Photo d'un artiste relue après 30 jours (elle change parfois). */
const ARTISTE_FRAIS_MS = 30 * 24 * 60 * 60 * 1000
/** Pages de likes lues au plus par synchro (50 likes par page). */
const PAGES_LIKES_MAX = 200

const json = (status: number, body: unknown) => Response.json(body, { status })

/** Erreur dite à l'utilisateur, enregistrée dans meloflow_sync. */
class ErreurCollecte extends Error {}

/** Quota de l'app Spotify épuisé : on arrête la collecte de tous les comptes. */
class QuotaEpuise extends ErreurCollecte {}

function adminClient(): SupabaseClient {
  return createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!)
}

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

const roleAnnonce = (jwt: string): string | null => {
  try {
    const partie = jwt.split(".")[1]
    const texte = atob(partie.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(partie.length / 4) * 4, "="))
    const role = JSON.parse(texte)?.role
    return typeof role === "string" ? role : null
  } catch {
    return null
  }
}

/**
 * Appel du cron en service role (même règle que la fonction taches) : la clé du
 * coffre peut différer de SUPABASE_SERVICE_ROLE_KEY ; un JWT qui se dit service_role
 * est alors vérifié sur une table que seule la service_role peut lire.
 */
async function appelSysteme(req: Request): Promise<boolean> {
  const authHeader = req.headers.get("Authorization")
  if (!authHeader?.startsWith("Bearer ")) return false
  const jeton = authHeader.slice("Bearer ".length)
  if (jeton === Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")) return true
  if (roleAnnonce(jeton) !== "service_role") return false
  const client = createClient(Deno.env.get("SUPABASE_URL")!, jeton, { auth: { persistSession: false, autoRefreshToken: false } })
  const { error } = await client.from("spotify_oauth_state").select("state", { head: true, count: "exact" })
  if (error) console.error(`[${TAG}] jeton service_role refusé`)
  return !error
}

const lireBody = async (req: Request): Promise<Record<string, unknown> | null> => {
  try {
    const body = await req.json()
    return body && typeof body === "object" ? body as Record<string, unknown> : null
  } catch {
    return null
  }
}

Deno.serve(withCors(async (req) => {
  if (req.method !== "POST") return json(405, { error: "Méthode non autorisée" })
  try {
    const admin = adminClient()
    if (await appelSysteme(req)) {
      const body = await lireBody(req)
      if (body?.action === "collecte") return json(200, await collecte(admin))
      if (body?.action === "enrichir") return json(200, await enrichirExterne(admin))
      return json(400, { error: "Action inconnue" })
    }

    const userId = await authenticate(req)
    if (!userId) return json(401, { error: "Unauthorized" })
    const refus = await requireModule(admin, userId, "meloflow")
    if (refus) return refus

    const body = await lireBody(req)
    if (!body) return json(400, { error: "Corps de requête invalide." })
    if (body.action === "synchroniser") {
      const resultat = await synchroniser(admin, userId)
      return json(200, resultat)
    }
    if (body.action === "importer") return await importer(admin, userId, body.ecoutes)
    if (body.action === "playlist") return await playlist(admin, userId, body)
    if (body.action === "mood") return await playlistMood(admin, userId, body)
    if (body.action === "extrait") return await extrait(admin, body.id)
    return json(400, { error: "Action inconnue" })
  } catch (err) {
    return internalError(TAG, err)
  }
}))

// ── Appels Spotify ───────────────────────────────────────────────────────────

interface Ecriture {
  methode: "POST" | "PUT"
  corps: string
  type?: string
}

/** Playlist introuvable ou plus modifiable sur Spotify (404). */
class Introuvable extends ErreurCollecte {}

/**
 * Appel à l'API Spotify (GET, ou l'écriture donnée). Un 429 de débit attend
 * Retry-After (5 s au plus) puis réessaie une fois ; un 429 QUOTA_EXCEEDED arrête
 * tout. Lève ErreurCollecte avec une phrase lisible sur tout autre échec.
 */
async function spotify(jeton: string, chemin: string, essai = 0, ecriture?: Ecriture): Promise<unknown> {
  let res: Response
  try {
    res = await fetch(`${SPOTIFY_API}${chemin}`, {
      method: ecriture?.methode ?? "GET",
      headers: {
        Authorization: `Bearer ${jeton}`,
        ...(ecriture ? { "Content-Type": ecriture.type ?? "application/json" } : {}),
      },
      body: ecriture?.corps,
    })
  } catch (err) {
    console.error(`[${TAG}] Spotify injoignable:`, chemin.split("?")[0], errorMessage(err))
    throw new ErreurCollecte("Spotify n'a pas répondu.")
  }
  if (res.status === 429) {
    const corps = await res.json().catch(() => null) as { reason?: string } | null
    if (corps?.reason === "QUOTA_EXCEEDED") throw new QuotaEpuise("Le quota de l'app Spotify est épuisé pour aujourd'hui.")
    const attente = Math.min(Number(res.headers.get("Retry-After") ?? "1"), 5)
    if (essai === 0 && Number.isFinite(attente)) {
      await new Promise((r) => setTimeout(r, Math.max(attente, 1) * 1000))
      return spotify(jeton, chemin, 1, ecriture)
    }
    throw new ErreurCollecte("Spotify limite les appels, la collecte reprendra plus tard.")
  }
  if (res.status === 401) throw new ErreurCollecte("La connexion à Spotify a expiré.")
  if (res.status === 403) throw new ErreurCollecte("Spotify refuse ce compte.")
  if (res.status === 404 && ecriture) throw new Introuvable("Playlist introuvable sur Spotify.")
  if (!res.ok) {
    console.error(`[${TAG}] Spotify ${res.status}:`, chemin.split("?")[0])
    throw new ErreurCollecte("Spotify n'a pas répondu.")
  }
  return await res.json().catch(() => null)
}

// ── Écritures ────────────────────────────────────────────────────────────────

/** Titres complets de l'API : remplacent ce qu'on avait (noms de l'export compris). */
async function enregistrerTitres(admin: SupabaseClient, titres: Titre[]): Promise<void> {
  if (titres.length === 0) return
  const enrichi_le = new Date().toISOString()
  for (let i = 0; i < titres.length; i += 500) {
    const { error } = await admin
      .from("meloflow_tracks")
      .upsert(titres.slice(i, i + 500).map((t) => ({ ...t, enrichi_le })), { onConflict: "id" })
    if (error) throw new Error(`meloflow_tracks: ${error.message}`)
  }
}

// ── Synchro d'un compte ──────────────────────────────────────────────────────

interface EtatSync {
  derniere_ecoute: string | null
  likes_complets_le: string | null
}

export interface ResultatSynchro {
  etat: "ok" | "absente" | "erreur"
  ecoutes: number
  likes: number
  enrichis: number
  erreur?: string
}

async function lireEtat(admin: SupabaseClient, userId: string): Promise<EtatSync> {
  const { data, error } = await admin
    .from("meloflow_sync")
    .select("derniere_ecoute, likes_complets_le")
    .eq("user_id", userId)
    .maybeSingle()
  if (error) throw new Error(`meloflow_sync: ${error.message}`)
  return (data as EtatSync | null) ?? { derniere_ecoute: null, likes_complets_le: null }
}

async function ecrireEtat(admin: SupabaseClient, userId: string, champs: Record<string, unknown>): Promise<void> {
  const { error } = await admin.from("meloflow_sync").upsert({ user_id: userId, ...champs }, { onConflict: "user_id" })
  if (error) console.error(`[${TAG}] meloflow_sync:`, error.message)
}

/** Écoutes récentes depuis le curseur. Renvoie le nombre d'écoutes ajoutées. */
async function collecterRecentes(admin: SupabaseClient, userId: string, jeton: string, etat: EtatSync): Promise<number> {
  const after = etat.derniere_ecoute ? `&after=${Date.parse(etat.derniere_ecoute)}` : ""
  const recentes = lireRecentes(await spotify(jeton, `/me/player/recently-played?limit=50${after}`))
  if (recentes.ecoutes.length === 0) return 0
  await enregistrerTitres(admin, recentes.titres)
  const { data, error } = await admin.rpc("meloflow_ajouter_recentes", { p_user_id: userId, p_ecoutes: recentes.ecoutes })
  if (error) throw new Error(`meloflow_ajouter_recentes: ${error.message}`)
  await ecrireEtat(admin, userId, { derniere_ecoute: new Date(recentes.curseur!).toISOString() })
  return typeof data === "number" ? data : 0
}

/**
 * Likes. Relecture complète au plus une fois par jour (les likes retirés
 * disparaissent), sinon les pages les plus récentes jusqu'au dernier like connu.
 * Renvoie le nombre de likes lus.
 */
async function collecterLikes(admin: SupabaseClient, userId: string, jeton: string, etat: EtatSync): Promise<number> {
  const complet = !etat.likes_complets_le || Date.now() - Date.parse(etat.likes_complets_le) > LIKES_COMPLETS_MS

  let dernierConnu: string | null = null
  if (!complet) {
    const { data, error } = await admin
      .from("meloflow_likes").select("ajoute_le").eq("user_id", userId)
      .order("ajoute_le", { ascending: false }).limit(1).maybeSingle()
    if (error) throw new Error(`meloflow_likes: ${error.message}`)
    dernierConnu = (data as { ajoute_le: string } | null)?.ajoute_le ?? null
  }

  const lus: { titre: Titre; ajoute_le: string }[] = []
  let fini = false
  for (let page = 0; page < PAGES_LIKES_MAX && !fini; page++) {
    const { likes, suite } = lirePageLikes(await spotify(jeton, `/me/tracks?limit=50&offset=${page * 50}`))
    for (const like of likes) {
      if (!complet && dernierConnu && Date.parse(like.ajoute_le) <= Date.parse(dernierConnu)) {
        fini = true
        break
      }
      lus.push(like)
    }
    if (!suite) fini = true
  }
  // Relecture complète coupée par la limite de pages : on ne retire rien.
  const toutLu = fini

  await enregistrerTitres(admin, [...new Map(lus.map((l) => [l.titre.id, l.titre])).values()])
  for (let i = 0; i < lus.length; i += 1000) {
    const { error } = await admin.from("meloflow_likes").upsert(
      lus.slice(i, i + 1000).map((l) => ({ user_id: userId, track_id: l.titre.id, ajoute_le: l.ajoute_le })),
      { onConflict: "user_id,track_id" },
    )
    if (error) throw new Error(`meloflow_likes: ${error.message}`)
  }

  if (complet && toutLu) {
    const garder = new Set(lus.map((l) => l.titre.id))
    const { data, error } = await admin.from("meloflow_likes").select("track_id").eq("user_id", userId)
    if (error) throw new Error(`meloflow_likes: ${error.message}`)
    const retires = ((data ?? []) as { track_id: string }[]).map((l) => l.track_id).filter((id) => !garder.has(id))
    for (let i = 0; i < retires.length; i += 200) {
      const { error: delError } = await admin.from("meloflow_likes").delete()
        .eq("user_id", userId).in("track_id", retires.slice(i, i + 200))
      if (delError) throw new Error(`meloflow_likes: ${delError.message}`)
    }
    await ecrireEtat(admin, userId, { likes_complets_le: new Date().toISOString() })
  }
  return lus.length
}

/** Titres venus de l'export, complétés par GET /tracks (album, image, durée, ISRC). */
async function enrichir(admin: SupabaseClient, jeton: string): Promise<number> {
  const { data, error } = await admin
    .from("meloflow_tracks").select("id").is("enrichi_le", null)
    .order("cree_le").limit(ENRICHIR_MAX)
  if (error) throw new Error(`meloflow_tracks: ${error.message}`)
  const ids = ((data ?? []) as { id: string }[]).map((t) => t.id)
  let enrichis = 0
  for (let i = 0; i < ids.length; i += 50) {
    const lot = ids.slice(i, i + 50)
    const titres = lireTitres(await spotify(jeton, `/tracks?ids=${lot.join(",")}`))
    await enregistrerTitres(admin, titres)
    // Un titre que Spotify ne rend plus garde ses noms : marqué pour ne pas le redemander.
    const absents = lot.filter((id) => !titres.some((t) => t.id === id))
    if (absents.length > 0) {
      await admin.from("meloflow_tracks").update({ enrichi_le: new Date().toISOString() }).in("id", absents)
    }
    enrichis += titres.length
  }
  return enrichis
}

/**
 * Photos des artistes (GET /artists) : artistes des titres sans ligne dans
 * meloflow_artists, ou lue il y a plus de 30 jours. Renvoie le nombre d'artistes lus.
 */
async function enrichirArtistes(admin: SupabaseClient, jeton: string): Promise<number> {
  const { data, error } = await admin.rpc("meloflow_artistes_a_lire", {
    p_avant: new Date(Date.now() - ARTISTE_FRAIS_MS).toISOString(),
    p_limite: ARTISTES_MAX,
  })
  if (error) throw new Error(`meloflow_artistes_a_lire: ${error.message}`)
  const ids = ((data ?? []) as { id: string }[]).map((a) => a.id).filter((id) => /^[0-9A-Za-z]{22}$/.test(id))
  let lus = 0
  for (let i = 0; i < ids.length; i += 50) {
    const lot = ids.slice(i, i + 50)
    const artistes = lireArtistes(await spotify(jeton, `/artists?ids=${lot.join(",")}`))
    const lu_le = new Date().toISOString()
    // Un artiste que Spotify ne rend pas est noté sans photo, pour ne pas le redemander tout de suite.
    const lignes = lot.map((id) => {
      const a = artistes.find((x) => x.id === id)
      return { id, nom: a?.nom ?? null, image: a?.image ?? null, genres_spotify: a?.genres ?? [], lu_le }
    })
    const { error: upError } = await admin.from("meloflow_artists").upsert(lignes, { onConflict: "id" })
    if (upError) throw new Error(`meloflow_artists: ${upError.message}`)
    lus += artistes.length
  }
  return lus
}

/** Synchro complète d'un compte : écoutes récentes, likes, puis titres à compléter. */
async function synchroniser(admin: SupabaseClient, userId: string): Promise<ResultatSynchro> {
  let jeton: string
  try {
    jeton = await getValidToken(admin, userId, PROVIDER)
  } catch (err) {
    if (err instanceof AucuneConnexionError) return { etat: "absente", ecoutes: 0, likes: 0, enrichis: 0 }
    if (err instanceof RafraichissementEchoueError) {
      const erreur = "La connexion à Spotify a expiré."
      await ecrireEtat(admin, userId, { erreur, erreur_le: new Date().toISOString() })
      return { etat: "erreur", ecoutes: 0, likes: 0, enrichis: 0, erreur }
    }
    throw err
  }

  const resultat: ResultatSynchro = { etat: "ok", ecoutes: 0, likes: 0, enrichis: 0 }
  try {
    const etat = await lireEtat(admin, userId)
    resultat.ecoutes = await collecterRecentes(admin, userId, jeton, etat)
    resultat.likes = await collecterLikes(admin, userId, jeton, etat)
    resultat.enrichis = await enrichir(admin, jeton)
    // Photos des artistes : un échec ne bloque pas la collecte (photo absente).
    await enrichirArtistes(admin, jeton).catch((err) => console.error(`[${TAG}] photos des artistes:`, errorMessage(err)))
    await ecrireEtat(admin, userId, { synchro_le: new Date().toISOString(), erreur: null, erreur_le: null })
  } catch (err) {
    if (!(err instanceof ErreurCollecte)) console.error(`[${TAG}] synchro:`, errorMessage(err))
    const erreur = err instanceof ErreurCollecte ? err.message : "La collecte n'a pas abouti."
    await ecrireEtat(admin, userId, { erreur, erreur_le: new Date().toISOString() })
    if (err instanceof QuotaEpuise) throw err
    return { ...resultat, etat: "erreur", erreur }
  }
  return resultat
}

/** Cron : chaque compte avec le module meloflow et une connexion Spotify, l'un après l'autre. */
async function collecte(admin: SupabaseClient): Promise<Record<string, unknown>> {
  const { data, error } = await admin.from("source_connections").select("user_id").eq("provider", PROVIDER)
  if (error) throw new Error(`source_connections: ${error.message}`)
  let comptes = 0
  let ecoutes = 0
  let erreurs = 0
  for (const { user_id } of (data ?? []) as { user_id: string }[]) {
    const acces = await loadAccess(admin, user_id)
    if (!hasModule(acces, "meloflow")) continue
    comptes++
    try {
      const r = await synchroniser(admin, user_id)
      ecoutes += r.ecoutes
      if (r.etat === "erreur") erreurs++
    } catch (err) {
      if (err instanceof QuotaEpuise) {
        console.error(`[${TAG}] collecte arrêtée : quota Spotify épuisé`)
        return { comptes, ecoutes, erreurs: erreurs + 1, quota: true }
      }
      erreurs++
      console.error(`[${TAG}] collecte d'un compte:`, errorMessage(err))
    }
  }
  return { comptes, ecoutes, erreurs }
}

// ── Enrichissement (lot M4) ──────────────────────────────────────────────────

/** Titres lus sur Deezer par passage (environ 120 ms chacun, sous son quota de 50 par 5 s). */
const DEEZER_MAX = 250
const DEEZER_PAUSE_MS = 120
/** Temps laissé à chaque source par passage, sous la limite de la fonction. */
const BUDGET_MS = 50_000

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** Source qui refuse (quota, panne) : on arrête cette source pour ce passage. */
class SourceIndisponible extends Error {}

async function lireJson(url: string): Promise<unknown> {
  let res: Response
  try {
    res = await fetch(url, { headers: { Accept: "application/json" } })
  } catch (err) {
    throw new SourceIndisponible(`injoignable (${errorMessage(err)})`)
  }
  if (res.status === 429 || res.status === 503 || res.status >= 500) throw new SourceIndisponible(`HTTP ${res.status}`)
  if (res.status === 404) return null
  if (!res.ok) throw new SourceIndisponible(`HTTP ${res.status}`)
  const corps = await res.json().catch(() => null) as { error?: { code?: number } } | null
  // Deezer répond 200 avec une erreur : 4 (quota) arrête, 800 (introuvable) n'est qu'une absence.
  if (corps?.error?.code === 4) throw new SourceIndisponible("quota Deezer")
  return corps
}

/**
 * Extrait de 30 s d'un titre, lu sur Deezer par son ISRC au moment de l'écoute :
 * le lien de Deezer expire au bout d'un quart d'heure, il n'est donc jamais gardé.
 * { url } ou { url: null } si Deezer n'a pas le titre ou pas d'extrait.
 */
async function extrait(admin: SupabaseClient, id: unknown): Promise<Response> {
  if (typeof id !== "string" || !/^[A-Za-z0-9]{10,40}$/.test(id)) return json(400, { error: "Titre invalide." })
  const { data, error } = await admin.from("meloflow_tracks").select("isrc").eq("id", id).maybeSingle()
  if (error) throw new Error(`meloflow_tracks: ${error.message}`)
  const code = isrcValide(data?.isrc)
  if (!code) return json(200, { url: null })
  try {
    const reponse = await lireJson(`https://api.deezer.com/track/isrc:${code}`) as { preview?: unknown } | null
    const url = typeof reponse?.preview === "string" && reponse.preview.startsWith("https://") ? reponse.preview : null
    return json(200, { url })
  } catch (err) {
    console.error(`[${TAG}] extrait Deezer:`, errorMessage(err))
    return json(503, { error: "Deezer ne répond pas." })
  }
}

/** BPM et volume des titres les plus écoutés qui n'ont pas encore été lus sur Deezer (par l'ISRC). */
async function enrichirBpm(admin: SupabaseClient): Promise<number> {
  const { data, error } = await admin.rpc("meloflow_titres_sans_bpm", { p_limite: DEEZER_MAX })
  if (error) throw new Error(`meloflow_titres_sans_bpm: ${error.message}`)
  const depart = Date.now()
  let lus = 0
  for (const { id, isrc } of (data ?? []) as { id: string; isrc: string }[]) {
    if (Date.now() - depart > BUDGET_MS) break
    const code = isrcValide(isrc)
    let bpm: number | null = null
    let volume: number | null = null
    if (code) {
      try {
        const reponse = await lireJson(`https://api.deezer.com/track/isrc:${code}`)
        bpm = lireBpmDeezer(reponse)
        volume = lireVolumeDeezer(reponse)
      } catch (err) {
        console.error(`[${TAG}] Deezer:`, errorMessage(err))
        break
      }
    }
    const { error: upError } = await admin.from("meloflow_tracks")
      .update({ bpm, volume, deezer_lu_le: new Date().toISOString() }).eq("id", id)
    if (upError) throw new Error(`meloflow_tracks: ${upError.message}`)
    lus++
    await pause(DEEZER_PAUSE_MS)
  }
  return lus
}

/** Titres classés par appel au modèle, et appels lancés ensemble à chaque passage. */
const CLASSER_LOT = 25
const CLASSER_APPELS = 3
const CLASSER_DELAI_MS = 110_000

/**
 * Classement par le modèle des titres qui n'en ont pas, les plus écoutés et
 * likés d'abord : CLASSER_APPELS lots de CLASSER_LOT en même temps. Un lot dont
 * la réponse est illisible est laissé pour le passage suivant. Renvoie les titres
 * classés, les tokens et le coût en dollars.
 */
async function classerTitres(admin: SupabaseClient): Promise<Record<string, number>> {
  const { data, error } = await admin.rpc("meloflow_titres_a_classer", { p_limite: CLASSER_LOT * CLASSER_APPELS })
  if (error) throw new Error(`meloflow_titres_a_classer: ${error.message}`)
  const titres = (data ?? []) as TitreAClasser[]
  const lots: TitreAClasser[][] = []
  for (let i = 0; i < titres.length; i += CLASSER_LOT) lots.push(titres.slice(i, i + CLASSER_LOT))
  const bilans = await Promise.all(lots.map(async (lot) => {
    try {
      const reponse = await anthropicStructure({
        model: MODELE_CLASSEMENT,
        system: CONSIGNE,
        message: messageLot(lot),
        max_tokens: 16000,
        schema: SCHEMA,
        effort: "low",
        timeoutMs: CLASSER_DELAI_MS,
      })
      const lignes = reponse.arret === "end_turn" ? lireClassements(reponse.texte, lot.map((t) => t.id)) : []
      if (lignes.length < lot.length) console.error(`[${TAG}] classement: ${lignes.length} sur ${lot.length} (arrêt ${reponse.arret})`)
      if (lignes.length > 0) {
        const classe_le = new Date().toISOString()
        const { error: upError } = await admin.from("meloflow_classement")
          .upsert(lignes.map((l) => ({ ...l, modele: MODELE_CLASSEMENT, classe_le })), { onConflict: "track_id" })
        if (upError) throw new Error(`meloflow_classement: ${upError.message}`)
      }
      return { classes: lignes.length, entree: reponse.entree, sortie: reponse.sortie }
    } catch (err) {
      console.error(`[${TAG}] classement:`, errorMessage(err))
      return { classes: 0, entree: 0, sortie: 0 }
    }
  }))
  const total = bilans.reduce((s, b) => ({ classes: s.classes + b.classes, entree: s.entree + b.entree, sortie: s.sortie + b.sortie }), { classes: 0, entree: 0, sortie: 0 })
  return { ...total, dollars: coutDollars(total.entree, total.sortie) }
}

/** Cron : BPM et volume de Deezer, et classement des titres, en même temps ; un échec de l'un n'arrête pas l'autre. */
async function enrichirExterne(admin: SupabaseClient): Promise<Record<string, unknown>> {
  const [bpm, classement] = await Promise.all([
    enrichirBpm(admin).catch((err) => {
      console.error(`[${TAG}] BPM:`, errorMessage(err))
      return -1
    }),
    classerTitres(admin).catch((err) => {
      console.error(`[${TAG}] classement:`, errorMessage(err))
      return null
    }),
  ])
  return { bpm, classement }
}

// ── Import ───────────────────────────────────────────────────────────────────

async function importer(admin: SupabaseClient, userId: string, brut: unknown): Promise<Response> {
  const ecoutes = validerImport(brut)
  if (!ecoutes) return json(400, { error: "Paquet d'écoutes invalide." })
  if (ecoutes.length === 0) return json(200, { recues: 0, ajoutees: 0 })
  const { data, error } = await admin.rpc("meloflow_importer", { p_user_id: userId, p_ecoutes: ecoutes })
  if (error) {
    console.error(`[${TAG}] import:`, error.message)
    return json(500, { error: "Ce paquet d'écoutes n'a pas pu être enregistré." })
  }
  return json(200, { recues: ecoutes.length, ajoutees: typeof data === "number" ? data : 0 })
}

// ── Playlist du mois (lot M3) ────────────────────────────────────────────────

const ecrire = (jeton: string, chemin: string, ecriture: Ecriture) => spotify(jeton, chemin, 0, ecriture)

/** Titres de la playlist, par paquets de 100 : le premier remplace, les suivants s'ajoutent. */
async function poserTitres(jeton: string, id: string, titres: string[], remplacer: boolean): Promise<void> {
  for (let i = 0; i < titres.length; i += 100) {
    const uris = titres.slice(i, i + 100).map((t) => `spotify:track:${t}`)
    await ecrire(jeton, `/playlists/${id}/items`, {
      methode: i === 0 && remplacer ? "PUT" : "POST",
      corps: JSON.stringify({ uris }),
    })
  }
}

interface Cible {
  /** Table où garder la playlist, et la clé qui la désigne pour ce compte. */
  table: "meloflow_playlists" | "meloflow_moods"
  cle: Record<string, string>
  nom: string
  description: string
  titres: string[]
  pochettes: string[]
  reglages: Record<string, unknown>
  image: string | null
}

/**
 * Crée une playlist sur Spotify (privée), ou remplace ses titres si elle existe
 * déjà dans sa table (recréée si Spotify ne la trouve plus), pose la pochette (un
 * échec ne bloque pas), puis l'enregistre. Réponse { spotify_id, nom, titres, cree }.
 */
async function poserPlaylist(admin: SupabaseClient, userId: string, cible: Cible): Promise<Response> {
  let jeton: string
  try {
    jeton = await getValidToken(admin, userId, PROVIDER)
  } catch (err) {
    if (err instanceof AucuneConnexionError || err instanceof RafraichissementEchoueError) {
      return json(409, { error: "Reconnecte Spotify pour créer ta playlist.", code: "spotify_a_reconnecter" })
    }
    throw err
  }

  let lecture = admin.from(cible.table).select("spotify_id").eq("user_id", userId)
  for (const [champ, valeur] of Object.entries(cible.cle)) lecture = lecture.eq(champ, valeur)
  const { data: existante, error } = await lecture.maybeSingle()
  if (error) throw new Error(`${cible.table}: ${error.message}`)

  let id = (existante as { spotify_id: string } | null)?.spotify_id ?? null
  let cree = false
  try {
    if (id) {
      try {
        await poserTitres(jeton, id, cible.titres, true)
      } catch (err) {
        if (!(err instanceof Introuvable)) throw err
        id = null
      }
    }
    if (!id) {
      id = idPlaylist(await ecrire(jeton, "/me/playlists", {
        methode: "POST",
        corps: JSON.stringify({ name: cible.nom, description: cible.description, public: false }),
      }))
      if (!id) throw new ErreurCollecte("Spotify n'a pas créé la playlist.")
      cree = true
      await poserTitres(jeton, id, cible.titres, false)
    }
  } catch (err) {
    if (!(err instanceof ErreurCollecte)) throw err
    console.error(`[${TAG}] playlist:`, err.message)
    return json(502, { error: "Spotify n'a pas enregistré la playlist. Réessaie." })
  }

  if (cible.image) {
    await ecrire(jeton, `/playlists/${id}/images`, { methode: "PUT", corps: cible.image, type: "image/jpeg" })
      .catch((err) => console.error(`[${TAG}] pochette:`, errorMessage(err)))
  }

  const maintenant = new Date().toISOString()
  const { error: upError } = await admin.from(cible.table).upsert({
    user_id: userId,
    ...cible.cle,
    spotify_id: id,
    nom: cible.nom,
    titres: cible.titres,
    pochettes: cible.pochettes,
    reglages: cible.reglages,
    maj_le: maintenant,
    ...(cree ? { cree_le: maintenant } : {}),
  }, { onConflict: `user_id,${Object.keys(cible.cle).join(",")}` })
  if (upError) throw new Error(`${cible.table}: ${upError.message}`)

  return json(200, { spotify_id: id, nom: cible.nom, titres: cible.titres.length, cree })
}

/** Playlist d'un mois (lot M3) : une seule par mois, « Meloflow : Novembre 2026 ». */
async function playlist(admin: SupabaseClient, userId: string, body: Record<string, unknown>): Promise<Response> {
  const demande = validerPlaylist(body)
  if (!demande) return json(400, { error: "Playlist invalide." })
  return await poserPlaylist(admin, userId, {
    table: "meloflow_playlists",
    cle: { mois: demande.mois },
    nom: nomPlaylist(demande.mois),
    description: descriptionPlaylist(demande.reglages),
    titres: demande.titres,
    pochettes: demande.pochettes,
    reglages: demande.reglages,
    image: demande.image,
  })
}

/** Playlist d'un mood : une seule par mood, « Meloflow : Énergique ». */
async function playlistMood(admin: SupabaseClient, userId: string, body: Record<string, unknown>): Promise<Response> {
  const demande = validerPlaylistMood(body)
  if (!demande) return json(400, { error: "Playlist invalide." })
  return await poserPlaylist(admin, userId, {
    table: "meloflow_moods",
    cle: { mood: demande.mood },
    nom: nomPlaylistMood(demande.mood),
    description: descriptionMood(demande.mood),
    titres: demande.titres,
    pochettes: demande.pochettes,
    reglages: demande.reglages,
    image: demande.image,
  })
}
