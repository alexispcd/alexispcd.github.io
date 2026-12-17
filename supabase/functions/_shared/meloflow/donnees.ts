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
    if (id && nom) artistes.push({ id, nom, image: imageAlbum(r.images) })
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
