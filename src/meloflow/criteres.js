// Critères du classement des titres (choix d'Alexis du 18 décembre 2026) : listes
// fermées partagées avec l'Edge Function meloflow, qui les donne au modèle.
import criteres from '../../supabase/functions/_shared/meloflow/criteres.json' with { type: 'json' }

/** Moods : { id, nom, couleur } (couleur fixe de la carte, texte blanc). */
export const MOODS = criteres.moods.map(({ id, nom, couleur }) => ({ id, nom, couleur }))
/** Moments : { id, nom }. */
export const MOMENTS = criteres.moments.map(({ id, nom }) => ({ id, nom }))
/** Genres : { id, nom }. */
export const GENRES = criteres.genres.map(({ id, nom }) => ({ id, nom }))

/** Valeurs de chaque critère sur la fiche d'un titre : [au moins, au plus]. */
export const BORNES = { moods: [1, 3], moments: [0, 3], genres: [1, 3] }

/** Confiance du modèle sous laquelle un titre est « À vérifier ». */
export const SEUIL_CONFIANCE = 0.5

const parId = (liste) => new Map(liste.map((c) => [c.id, c]))
const moods = parId(MOODS)
const moments = parId(MOMENTS)
const genres = parId(GENRES)

export const moodDe = (id) => moods.get(id) ?? null
export const momentDe = (id) => moments.get(id) ?? null
export const nomGenreClasse = (id) => genres.get(id)?.nom ?? id

/**
 * Entrée de l'onglet Playlists ouverte dans le créateur (`#/mood/:id`) : un mood,
 * un moment (« moment-nuit ») ou « surmesure ». { id, nom, couleur, moods,
 * moments } (sélection de départ), ou null pour un id inconnu.
 */
export const entreeDe = (id) => {
  if (id === 'surmesure') return { id, nom: 'Sur mesure', couleur: null, moods: [], moments: [] }
  if (typeof id === 'string' && id.startsWith('moment-')) {
    const m = momentDe(id.slice('moment-'.length))
    return m ? { id, nom: m.nom, couleur: null, moods: [], moments: [m.id] } : null
  }
  const m = moodDe(id)
  return m ? { id, nom: m.nom, couleur: m.couleur, moods: [m.id], moments: [] } : null
}
