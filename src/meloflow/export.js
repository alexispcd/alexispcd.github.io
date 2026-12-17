// Lecture de l'export Spotify « Extended streaming history » dans le navigateur, sans
// React. Seuls les fichiers Streaming_History_Audio_*.json sont pris : les podcasts
// et les champs techniques (adresse IP, pays, appareil) ne quittent jamais le téléphone.
// Testé par export.test.js.

/** Écoutes envoyées par appel à la fonction meloflow (elle en accepte 2000). */
export const TAILLE_PAQUET = 1000

const URI_TITRE = /^spotify:track:([0-9A-Za-z]{22})$/

const texte = (v) => (typeof v === 'string' && v.trim() ? v.trim() : null)

/**
 * Une ligne de l'export vers une écoute à envoyer, ou null : épisode, fichier local,
 * titre sans identifiant ou date illisible.
 */
export const ecouteDepuisExport = (ligne) => {
  if (!ligne || typeof ligne !== 'object') return null
  const id = typeof ligne.spotify_track_uri === 'string' ? URI_TITRE.exec(ligne.spotify_track_uri)?.[1] : null
  if (!id) return null
  const date = typeof ligne.ts === 'string' ? new Date(ligne.ts) : null
  if (!date || Number.isNaN(date.getTime())) return null
  const ms = Number.isFinite(ligne.ms_played) && ligne.ms_played >= 0 ? Math.round(ligne.ms_played) : null
  return {
    track_id: id,
    ecoute_le: date.toISOString(),
    ms_ecoute: ms,
    passe: typeof ligne.skipped === 'boolean' ? ligne.skipped : null,
    nom: texte(ligne.master_metadata_track_name),
    artiste: texte(ligne.master_metadata_album_artist_name),
    album: texte(ligne.master_metadata_album_album_name),
  }
}

/** Le nom désigne un fichier d'écoutes musicales de l'export étendu. */
export const estFichierAudio = (nom) => /^Streaming_History_Audio_.*\.json$/i.test(nom ?? '')

/**
 * Contenu d'un fichier de l'export : { ecoutes, ignorees }, ou null si le texte
 * n'est pas une liste JSON.
 */
export const lireFichierExport = (contenu) => {
  let lignes
  try {
    lignes = JSON.parse(contenu)
  } catch {
    return null
  }
  if (!Array.isArray(lignes)) return null
  const ecoutes = []
  let ignorees = 0
  for (const ligne of lignes) {
    const ecoute = ecouteDepuisExport(ligne)
    if (ecoute) ecoutes.push(ecoute)
    else ignorees += 1
  }
  return { ecoutes, ignorees }
}

/** Écoutes de plusieurs fichiers, sans doublon (même titre au même instant), dans l'ordre du temps. */
export const fusionnerEcoutes = (listes) => {
  const vues = new Map()
  for (const liste of listes) {
    for (const e of liste) vues.set(`${e.ecoute_le}|${e.track_id}`, e)
  }
  return [...vues.values()].sort((a, b) => (a.ecoute_le < b.ecoute_le ? -1 : a.ecoute_le > b.ecoute_le ? 1 : 0))
}

/** Découpe en paquets de `taille`. */
export const decouper = (liste, taille = TAILLE_PAQUET) => {
  const paquets = []
  for (let i = 0; i < liste.length; i += taille) paquets.push(liste.slice(i, i + taille))
  return paquets
}
