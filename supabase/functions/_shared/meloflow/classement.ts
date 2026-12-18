// Classement des titres de Meloflow par un modèle (choix d'Alexis du 18 décembre
// 2026) : énergie, moods, moments et genres pris dans des listes fermées
// (criteres.json, lu aussi par l'app), avec une confiance. Sans React ni réseau :
// la consigne, le schéma de sortie et la lecture de la réponse. Testé par
// classement_test.ts.

import criteres from "./criteres.json" with { type: "json" }

interface Critere {
  id: string
  nom: string
  aide?: string
}

export const MOODS_IDS: string[] = (criteres.moods as Critere[]).map((m) => m.id)
export const MOMENTS_IDS: string[] = (criteres.moments as Critere[]).map((m) => m.id)
export const GENRES_IDS: string[] = (criteres.genres as Critere[]).map((g) => g.id)

/** Bornes du nombre de valeurs de chaque critère. */
export const BORNES = {
  moods: [1, 3],
  moments: [0, 3],
  genres: [1, 3],
} as const

export const MODELE_CLASSEMENT = "claude-sonnet-5-5"

/** Titre à classer, tel que le lit meloflow_titres_a_classer. */
export interface TitreAClasser {
  id: string
  nom: string
  artistes: string[]
  album: string | null
  annee: number | null
  bpm: number | null
  volume: number | null
  genres_spotify: string[]
}

/** Classement d'un titre, prêt pour meloflow_classement. */
export interface Classement {
  track_id: string
  energie: number
  moods: string[]
  moments: string[]
  genres: string[]
  confiance: number
  connu: boolean
}

const liste = (items: Critere[], avecAide: boolean) =>
  items.map((c) => `- ${c.id} : ${c.nom}${avecAide && c.aide ? ` (${c.aide})` : ""}`).join("\n")

/** Consigne fixe (identique à chaque appel). */
export const CONSIGNE = `Tu classes des morceaux de musique pour une app qui construit des playlists par ambiance. La bibliothèque est surtout du rap français, avec du R&B, de la pop et de l'électro.

Pour chaque morceau reçu, donne :
- energie : entier de 0 (très calme) à 100 (très intense), d'après le tempo, la force de la prod et du flow ;
- moods : 1 à 3 identifiants parmi la liste Moods, le plus juste en premier ;
- moments : 0 à 3 identifiants parmi la liste Moments, seulement si le morceau s'y prête clairement ;
- genres : 1 à 3 identifiants parmi la liste Genres, le plus juste en premier ;
- connu : true si tu connais vraiment ce morceau précis (pas seulement l'artiste) ;
- confiance : de 0 à 1, ta certitude sur l'ensemble du classement. Sous 0,5 si tu ne connais pas le morceau et devines à partir de l'artiste, du titre et des mesures.

Indices fournis quand ils existent : genres Spotify de l'artiste, BPM et volume (gain en dB, de -14 pour un son calme à -5 pour un son fort) mesurés par Deezer. N'invente pas : si tu ne connais pas le morceau, dis-le avec connu false et une confiance basse.

Réponds pour chaque morceau reçu, avec son id tel quel.

Moods :
${liste(criteres.moods as Critere[], true)}

Moments :
${liste(criteres.moments as Critere[], true)}

Genres :
${liste(criteres.genres as Critere[], false)}`

/** Schéma de la sortie structurée (les bornes sont vérifiées à la lecture). */
export const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["titres"],
  properties: {
    titres: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["id", "energie", "moods", "moments", "genres", "connu", "confiance"],
        properties: {
          id: { type: "string" },
          energie: { type: "integer" },
          moods: { type: "array", items: { type: "string", enum: MOODS_IDS } },
          moments: { type: "array", items: { type: "string", enum: MOMENTS_IDS } },
          genres: { type: "array", items: { type: "string", enum: GENRES_IDS } },
          connu: { type: "boolean" },
          confiance: { type: "number" },
        },
      },
    },
  },
}

/** Message d'un lot : une ligne JSON par titre, sans champ vide. */
export const messageLot = (titres: TitreAClasser[]): string => {
  const lignes = titres.map((t) => {
    const o: Record<string, unknown> = { id: t.id, titre: t.nom, artistes: t.artistes }
    if (t.album) o.album = t.album
    if (t.annee) o.annee = t.annee
    if (t.genres_spotify.length > 0) o.genres_spotify = t.genres_spotify.slice(0, 6)
    if (t.bpm) o.bpm = Math.round(t.bpm)
    if (t.volume != null) o.volume_db = t.volume
    return JSON.stringify(o)
  })
  return `Classe ces ${titres.length} morceaux :\n${lignes.join("\n")}`
}

/** Valeurs gardées : connues, sans doublon, dans l'ordre, coupées au maximum. */
const garder = (brut: unknown, permis: string[], max: number): string[] => {
  if (!Array.isArray(brut)) return []
  const vus: string[] = []
  for (const v of brut) {
    if (typeof v === "string" && permis.includes(v) && !vus.includes(v)) vus.push(v)
    if (vus.length >= max) break
  }
  return vus
}

/**
 * Réponse du modèle (texte JSON de la sortie structurée) -> classements des titres
 * demandés. Un titre inconnu, en double ou sans mood ni genre valable est écarté :
 * il sera redemandé au passage suivant.
 */
export const lireClassements = (texte: string, demandes: string[]): Classement[] => {
  let brut: unknown
  try {
    brut = JSON.parse(texte)
  } catch {
    return []
  }
  const titres = (brut as { titres?: unknown } | null)?.titres
  if (!Array.isArray(titres)) return []
  const attendus = new Set(demandes)
  const faits = new Set<string>()
  const sortie: Classement[] = []
  for (const t of titres) {
    const o = t as Record<string, unknown> | null
    const id = typeof o?.id === "string" ? o.id : null
    if (!id || !attendus.has(id) || faits.has(id)) continue
    const moods = garder(o!.moods, MOODS_IDS, BORNES.moods[1])
    const genres = garder(o!.genres, GENRES_IDS, BORNES.genres[1])
    if (moods.length < BORNES.moods[0] || genres.length < BORNES.genres[0]) continue
    const energie = typeof o!.energie === "number" && Number.isFinite(o!.energie) ? Math.round(Math.min(100, Math.max(0, o!.energie))) : null
    if (energie === null) continue
    const confiance = typeof o!.confiance === "number" && Number.isFinite(o!.confiance)
      ? Math.round(Math.min(1, Math.max(0, o!.confiance)) * 100) / 100
      : 0
    faits.add(id)
    sortie.push({
      track_id: id,
      energie,
      moods,
      moments: garder(o!.moments, MOMENTS_IDS, BORNES.moments[1]),
      genres,
      confiance,
      connu: o!.connu === true,
    })
  }
  return sortie
}

/** Coût d'un appel en dollars (Sonnet 5.5 : 2 $ et 10 $ par million de tokens, entrée et sortie). */
export const coutDollars = (entree: number, sortie: number): number =>
  Math.round(((entree * 2 + sortie * 10) / 1_000_000) * 10000) / 10000
