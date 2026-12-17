// Lecture des réponses de l'API Spotify et des écoutes importées, pour l'Edge
// Function meloflow (lot M1). Module pur, testé : aucune requête ici.

/** Ligne de meloflow_tracks. */
export interface Titre {
  id: string
  nom: string
  artistes: { id?: string; nom: string }[]
  album_id: string | null
  album_nom: string | null
  album_image: string | null
  sortie: string | null
  duree_ms: number | null
  isrc: string | null
}

const texte = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : null)

/** Image d'album la plus proche de 300 px (assez nette pour une liste, légère). */
const imageAlbum = (images: unknown): string | null => {
  if (!Array.isArray(images)) return null
  const valides = images.filter((i) => i && typeof i.url === "string" && i.url.startsWith("https://"))
  if (valides.length === 0) return null
  valides.sort((a, b) => Math.abs((a.width ?? 300) - 300) - Math.abs((b.width ?? 300) - 300))
  return valides[0].url
}

/**
 * Titre lu dans un objet track de l'API (recently-played, likes, GET /tracks).
 * null pour un épisode, un fichier local ou un objet sans id.
 */
export const titreDepuisSpotify = (brut: unknown): Titre | null => {
  if (!brut || typeof brut !== "object") return null
  const t = brut as Record<string, unknown>
  if (t.type !== undefined && t.type !== "track") return null
  if (t.is_local === true) return null
  const id = texte(t.id)
  const nom = texte(t.name)
  if (!id || !nom) return null
  const album = (t.album && typeof t.album === "object" ? t.album : {}) as Record<string, unknown>
  const artistes = (Array.isArray(t.artists) ? t.artists : [])
    .map((a) => ({ id: texte(a?.id) ?? undefined, nom: texte(a?.name) }))
    .filter((a): a is { id: string | undefined; nom: string } => a.nom !== null)
    .map((a) => (a.id ? { id: a.id, nom: a.nom } : { nom: a.nom }))
  const ids = (t.external_ids && typeof t.external_ids === "object" ? t.external_ids : {}) as Record<string, unknown>
  return {
    id,
    nom,
    artistes,
    album_id: texte(album.id),
    album_nom: texte(album.name),
    album_image: imageAlbum(album.images),
    sortie: texte(album.release_date),
    duree_ms: typeof t.duration_ms === "number" ? Math.round(t.duration_ms) : null,
    isrc: texte(ids.isrc),
  }
}

/** Date ISO valide, ou null. */
const dateIso = (v: unknown): string | null => {
  if (typeof v !== "string") return null
  const ms = Date.parse(v)
  return Number.isNaN(ms) ? null : new Date(ms).toISOString()
}

export interface Recentes {
  titres: Titre[]
  ecoutes: { track_id: string; ecoute_le: string }[]
  /** played_at le plus récent, en ms (prochain curseur after), ou null sans écoute. */
  curseur: number | null
}

/** Réponse de GET /me/player/recently-played. */
export const lireRecentes = (brut: unknown): Recentes => {
  const items = brut && typeof brut === "object" && Array.isArray((brut as { items?: unknown }).items)
    ? (brut as { items: unknown[] }).items
    : []
  const titres = new Map<string, Titre>()
  const ecoutes: Recentes["ecoutes"] = []
  let curseur: number | null = null
  for (const item of items) {
    if (!item || typeof item !== "object") continue
    const { track, played_at } = item as { track?: unknown; played_at?: unknown }
    const titre = titreDepuisSpotify(track)
    const le = dateIso(played_at)
    if (!titre || !le) continue
    titres.set(titre.id, titre)
    ecoutes.push({ track_id: titre.id, ecoute_le: le })
    const ms = Date.parse(le)
    if (curseur === null || ms > curseur) curseur = ms
  }
  return { titres: [...titres.values()], ecoutes, curseur }
}

export interface PageLikes {
  likes: { titre: Titre; ajoute_le: string }[]
  /** Vrai s'il reste une page après celle-ci. */
  suite: boolean
}

/** Une page de GET /me/tracks. */
export const lirePageLikes = (brut: unknown): PageLikes => {
  const page = (brut && typeof brut === "object" ? brut : {}) as { items?: unknown; next?: unknown }
  const items = Array.isArray(page.items) ? page.items : []
  const likes: PageLikes["likes"] = []
  for (const item of items) {
    if (!item || typeof item !== "object") continue
    const { track, added_at } = item as { track?: unknown; added_at?: unknown }
    const titre = titreDepuisSpotify(track)
    const le = dateIso(added_at)
    if (titre && le) likes.push({ titre, ajoute_le: le })
  }
  return { likes, suite: typeof page.next === "string" && page.next.length > 0 }
}

/** Réponse de GET /tracks?ids= : les titres lisibles. */
export const lireTitres = (brut: unknown): Titre[] => {
  const liste = brut && typeof brut === "object" && Array.isArray((brut as { tracks?: unknown }).tracks)
    ? (brut as { tracks: unknown[] }).tracks
    : []
  return liste.map(titreDepuisSpotify).filter((t): t is Titre => t !== null)
}

/** Ligne de meloflow_artists. */
export interface Artiste {
  id: string
  nom: string
  image: string | null
  /** Genres donnés par Spotify (souvent vides depuis 2025), en minuscules. */
  genres: string[]
}

/** Genres lisibles d'une liste brute : minuscules, sans doublon, 10 au plus. */
export const lireGenres = (brut: unknown): string[] => {
  if (!Array.isArray(brut)) return []
  const genres = brut
    .map((g) => (typeof g === "string" ? g : (g as { name?: unknown })?.name))
    .filter((g): g is string => typeof g === "string" && g.trim().length > 0 && g.length <= 60)
    .map((g) => g.trim().toLowerCase())
  return [...new Set(genres)].slice(0, 10)
}

/** Réponse de GET /artists?ids= : les artistes lisibles, avec leur photo la plus proche de 300 px. */
export const lireArtistes = (brut: unknown): Artiste[] => {
  const liste = brut && typeof brut === "object" && Array.isArray((brut as { artists?: unknown }).artists)
    ? (brut as { artists: unknown[] }).artists
    : []
  const artistes: Artiste[] = []
  for (const a of liste) {
    if (!a || typeof a !== "object") continue
    const r = a as Record<string, unknown>
    const id = texte(r.id)
    const nom = texte(r.name)
    if (id && nom) artistes.push({ id, nom, image: imageAlbum(r.images), genres: lireGenres(r.genres) })
  }
  return artistes
}

// ── Import de l'export ───────────────────────────────────────────────────────

/** Paquet d'import le plus gros accepté par la fonction. */
export const IMPORT_MAX = 2000

const ID_TITRE = /^[0-9A-Za-z]{22}$/

export interface EcouteExport {
  track_id: string
  ecoute_le: string
  ms_ecoute: number | null
  passe: boolean | null
  nom: string | null
  artiste: string | null
  album: string | null
}

const court = (v: unknown, max: number): string | null => {
  const t = texte(v)
  return t === null ? null : t.slice(0, max)
}

/**
 * Écoutes envoyées par le front (déjà extraites des fichiers de l'export). Garde
 * les lignes valides, ignore les autres. -> null si le corps n'est pas une liste
 * ou dépasse IMPORT_MAX.
 */
export const validerImport = (brut: unknown): EcouteExport[] | null => {
  if (!Array.isArray(brut) || brut.length > IMPORT_MAX) return null
  const valides: EcouteExport[] = []
  for (const e of brut) {
    if (!e || typeof e !== "object") continue
    const r = e as Record<string, unknown>
    const id = typeof r.track_id === "string" && ID_TITRE.test(r.track_id) ? r.track_id : null
    const le = dateIso(r.ecoute_le)
    if (!id || !le) continue
    const ms = typeof r.ms_ecoute === "number" && Number.isFinite(r.ms_ecoute) && r.ms_ecoute >= 0
      ? Math.min(Math.round(r.ms_ecoute), 2_000_000_000)
      : null
    valides.push({
      track_id: id,
      ecoute_le: le,
      ms_ecoute: ms,
      passe: typeof r.passe === "boolean" ? r.passe : null,
      nom: court(r.nom, 300),
      artiste: court(r.artiste, 300),
      album: court(r.album, 300),
    })
  }
  return valides
}

// ── Playlist du mois (lot M3) ────────────────────────────────────────────────

/** Titres au plus dans une playlist du mois (le front en propose 50 au plus). */
export const PLAYLIST_MAX = 100
/** Image de pochette en base64 : Spotify refuse au-delà de 256 Ko. */
export const IMAGE_MAX = 256 * 1024
const MOIS = /^\d{4}-(0[1-9]|1[0-2])-01$/
const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/
const POCHETTE = /^https:\/\/i\.scdn\.co\/image\/[0-9a-f]+$/

export interface DemandePlaylist {
  mois: string
  titres: string[]
  pochettes: string[]
  reglages: Record<string, unknown>
  image: string | null
}

/**
 * Demande de création de la playlist d'un mois, envoyée par le front :
 * { mois: "AAAA-MM-01", titres: [ids], pochettes?: [url i.scdn.co], reglages?,
 * image?: JPEG en base64 }. Titres sans doublon, 1 à PLAYLIST_MAX ; une image
 * illisible ou trop lourde est ignorée (Spotify garde sa mosaïque). -> null si
 * la demande est invalide.
 */
export const validerPlaylist = (brut: Record<string, unknown>): DemandePlaylist | null => {
  const mois = typeof brut.mois === "string" && MOIS.test(brut.mois) ? brut.mois : null
  if (!mois || !Array.isArray(brut.titres)) return null
  const titres = [...new Set(brut.titres.filter((t): t is string => typeof t === "string" && ID_TITRE.test(t)))]
  if (titres.length === 0 || titres.length !== brut.titres.length || titres.length > PLAYLIST_MAX) return null
  const pochettes = Array.isArray(brut.pochettes)
    ? brut.pochettes.filter((p): p is string => typeof p === "string" && POCHETTE.test(p)).slice(0, 4)
    : []
  const r = brut.reglages && typeof brut.reglages === "object" ? brut.reglages as Record<string, unknown> : {}
  const reglages: Record<string, unknown> = {}
  if (r.mode === "signature" || r.mode === "plus") reglages.mode = r.mode
  if (r.ordre === "vecu" || r.ordre === "score" || r.ordre === "tempo") reglages.ordre = r.ordre
  if (typeof r.taille === "number" && [20, 30, 50].includes(r.taille)) reglages.taille = r.taille
  if (typeof r.maxArtiste === "boolean") reglages.maxArtiste = r.maxArtiste
  if (typeof r.sansPrecedente === "boolean") reglages.sansPrecedente = r.sansPrecedente
  if (Array.isArray(r.genres)) {
    reglages.genres = r.genres.filter((g): g is string => typeof g === "string" && g.length > 0 && g.length <= 60).slice(0, 10)
  }
  const image = typeof brut.image === "string" && brut.image.length <= IMAGE_MAX && BASE64.test(brut.image)
    ? brut.image
    : null
  return { mois, titres, pochettes, reglages, image }
}

/** « Meloflow · Novembre 2026 » pour « 2026-11-01 ». */
export const nomPlaylist = (mois: string): string => {
  const NOMS = ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"]
  const [a, m] = mois.split("-").map(Number)
  return `Meloflow · ${NOMS[m - 1]} ${a}`
}

/** Description de la playlist sur Spotify, selon les réglages. */
export const descriptionPlaylist = (reglages: Record<string, unknown>): string => {
  const mode = reglages.mode === "plus" ? "les plus écoutés du mois" : "la signature du mois"
  return `Créée par Meloflow : ${mode}.`
}

/** Id d'une playlist créée par POST /me/playlists, ou null. */
export const idPlaylist = (brut: unknown): string | null => {
  const id = (brut as { id?: unknown } | null)?.id
  return typeof id === "string" && /^[0-9A-Za-z]{22}$/.test(id) ? id : null
}

// ── Enrichissement (lot M4) ──────────────────────────────────────────────────

/** ISRC tel que Deezer et MusicBrainz l'attendent : 12 caractères, sinon null. */
export const isrcValide = (isrc: unknown): string | null =>
  typeof isrc === "string" && /^[A-Z]{2}[A-Z0-9]{3}\d{7}$/.test(isrc.toUpperCase()) ? isrc.toUpperCase() : null

/**
 * BPM d'une réponse de Deezer (GET /track/isrc:XXX) : arrondi au dixième, null
 * si Deezer ne connaît pas le titre ou n'a pas de BPM (il renvoie alors 0).
 */
export const lireBpmDeezer = (brut: unknown): number | null => {
  const bpm = (brut as { bpm?: unknown } | null)?.bpm
  return typeof bpm === "number" && Number.isFinite(bpm) && bpm >= 30 && bpm <= 300 ? Math.round(bpm * 10) / 10 : null
}

/**
 * Volume d'un titre dans une réponse de Deezer (champ `gain`, en dB, de -40 à 10) :
 * arrondi au dixième, null si absent. Plus il est haut, plus le titre est fort.
 */
export const lireVolumeDeezer = (brut: unknown): number | null => {
  const gain = (brut as { gain?: unknown } | null)?.gain
  return typeof gain === "number" && Number.isFinite(gain) && gain !== 0 && gain >= -40 && gain <= 10
    ? Math.round(gain * 10) / 10
    : null
}

/** Nom comparable : minuscules, sans accent ni ponctuation. */
export const nomComparable = (nom: string): string =>
  nom.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "")

const MBID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

/**
 * MBID de l'artiste dans une réponse MusicBrainz (GET /isrc/XXX?inc=artist-credits) :
 * le crédit dont le nom correspond à `nom`, dans le premier enregistrement qui en a
 * un. null si aucun ne correspond (on ne devine pas).
 */
export const lireArtisteMB = (brut: unknown, nom: string): string | null => {
  const cible = nomComparable(nom)
  if (!cible) return null
  const enregistrements = (brut as { recordings?: unknown } | null)?.recordings
  if (!Array.isArray(enregistrements)) return null
  for (const e of enregistrements) {
    const credits = (e as { "artist-credit"?: unknown })?.["artist-credit"]
    if (!Array.isArray(credits)) continue
    for (const c of credits) {
      const artiste = (c as { name?: unknown; artist?: { id?: unknown; name?: unknown } })
      const noms = [artiste?.name, artiste?.artist?.name].filter((n): n is string => typeof n === "string")
      const id = artiste?.artist?.id
      if (typeof id === "string" && MBID.test(id) && noms.some((n) => nomComparable(n) === cible)) return id
    }
  }
  return null
}

/**
 * Genres d'un artiste MusicBrainz (GET /artist/MBID?inc=genres) : les plus votés
 * d'abord, 6 au plus, en minuscules.
 */
export const lireGenresMB = (brut: unknown): string[] => {
  const genres = (brut as { genres?: unknown } | null)?.genres
  if (!Array.isArray(genres)) return []
  const tries = genres
    .filter((g): g is { name: string; count?: number } => typeof g?.name === "string")
    .sort((a, b) => (b.count ?? 0) - (a.count ?? 0) || a.name.localeCompare(b.name))
  return lireGenres(tries.map((g) => g.name)).slice(0, 6)
}

// ── Playlists par mood ───────────────────────────────────────────────────────

/** Moods de Meloflow et leur nom sur Spotify. */
export const MOODS: Record<string, string> = {
  calme: "Calme",
  pose: "Posé",
  energique: "Énergique",
  afond: "À fond",
  nuit: "Nuit",
  love: "Love",
  oldschool: "Old school",
  surmesure: "Sur mesure",
}

export interface DemandeMood {
  mood: string
  titres: string[]
  pochettes: string[]
  reglages: Record<string, unknown>
  image: string | null
}

const borne = (v: unknown): number | null =>
  typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= 100 ? v : null

/**
 * Demande de création d'une playlist de mood : { mood, titres: [ids], pochettes?,
 * reglages?, image? }. Mêmes règles que la playlist du mois pour les titres, les
 * pochettes et l'image. -> null si la demande est invalide.
 */
export const validerPlaylistMood = (brut: Record<string, unknown>): DemandeMood | null => {
  const mood = typeof brut.mood === "string" && Object.hasOwn(MOODS, brut.mood) ? brut.mood : null
  if (!mood) return null
  const base = validerPlaylist({ ...brut, mois: "2000-01-01", reglages: {} })
  if (!base) return null
  const r = brut.reglages && typeof brut.reglages === "object" ? brut.reglages as Record<string, unknown> : {}
  const reglages: Record<string, unknown> = {}
  if (Array.isArray(r.energie) && r.energie.length === 2) {
    const [a, b] = r.energie.map(borne)
    if (a !== null && b !== null && a <= b) reglages.energie = [a, b]
  }
  if (r.source === "tout" || r.source === "likes" || r.source === "recent") reglages.source = r.source
  if (typeof r.taille === "number" && [20, 40, 60].includes(r.taille)) reglages.taille = r.taille
  if (r.ordre === "montee" || r.ordre === "melange") reglages.ordre = r.ordre
  if (Array.isArray(r.genres)) {
    reglages.genres = r.genres.filter((g): g is string => typeof g === "string" && g.length > 0 && g.length <= 60).slice(0, 10)
  }
  return { mood, titres: base.titres, pochettes: base.pochettes, reglages, image: base.image }
}

/** « Meloflow · Énergique ». */
export const nomPlaylistMood = (mood: string): string => `Meloflow · ${MOODS[mood] ?? mood}`

/** Description de la playlist de mood sur Spotify. */
export const descriptionMood = (mood: string): string => `Créée par Meloflow : mood ${MOODS[mood] ?? mood}.`
