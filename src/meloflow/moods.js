// Playlists par mood de Meloflow (maquette validée le 17 décembre 2026), sans
// React : énergie de chaque titre, filtres des moods, sélection, textes. Les audio
// features de Spotify n'existent plus pour l'app (403) : l'énergie vient du volume
// et du BPM de Deezer, corrigés par le genre. Testé par moods.test.js.

import { duree } from './stats.js'

/** Poids de chaque mesure dans l'énergie, ramenés aux mesures connues du titre. */
const POIDS = { volume: 0.6, bpm: 0.25, genre: 0.15 }

/** Volume de Deezer (gain, dB) : de calme à fort. */
const VOLUME_MIN = -14
const VOLUME_MAX = -5
/** Tempo : de lent à rapide. */
const BPM_MIN = 70
const BPM_MAX = 160

/** Genres qui tirent l'énergie vers le haut ou vers le bas (mots cherchés dans le genre). */
const GENRES_FORTS = ['drill', 'phonk', 'trap metal', 'metal', 'edm', 'grime', 'hardstyle', 'techno', 'dubstep', 'horrorcore', 'punk', 'trap']
const GENRES_DOUX = ['r&b', 'soul', 'chanson', 'soft pop', 'lo-fi', 'jazz', 'acoustic', 'ambient', 'folk', 'variété', 'indie pop']

/** Genres de l'ambiance Love. */
const GENRES_LOVE = ['r&b', 'soul', 'soft pop', 'love']

/** Année avant laquelle un titre est « Old school ». */
export const ANNEE_OLD_SCHOOL = 2012

/** Part des écoutes d'un titre la nuit pour l'ambiance Nuit, et écoutes de nuit au moins. */
const PART_NUIT = 0.3
const NUIT_MIN = 2

export const TAILLES = [20, 40, 60]

/**
 * Moods : `energie` [bas, haut] par défaut (rang du titre dans ta bibliothèque,
 * 0 le plus calme, 100 le plus fort), `couleur` de la carte (fixe, texte blanc).
 */
export const MOODS = [
  { id: 'calme', nom: 'Calme', sous: 'Énergie basse', energie: [0, 25], couleur: '#5b6f8c' },
  { id: 'pose', nom: 'Posé', sous: 'Énergie moyenne', energie: [25, 50], couleur: '#7a6a4f' },
  { id: 'energique', nom: 'Énergique', sous: 'Énergie haute', energie: [50, 75], couleur: '#b0532c' },
  { id: 'afond', nom: 'À fond', sous: 'Énergie max', energie: [75, 100], couleur: '#8c1f2e' },
  { id: 'nuit', nom: 'Nuit', sous: 'Ce que tu écoutes après 23 h', energie: [0, 100], couleur: '#2f3b52', ambiance: true },
  { id: 'love', nom: 'Love', sous: 'R&B, pop douce', energie: [0, 100], couleur: '#5c4b7a', ambiance: true },
  { id: 'oldschool', nom: 'Old school', sous: `Sortis avant ${ANNEE_OLD_SCHOOL}`, energie: [0, 100], couleur: '#3c5a3a', ambiance: true },
  { id: 'surmesure', nom: 'Sur mesure', sous: 'Tu règles tout', energie: [0, 100], couleur: '#3a3a3a', ambiance: true },
]

export const moodDe = (id) => MOODS.find((m) => m.id === id) ?? null

export const REGLAGES_DEFAUT = { source: 'tout', taille: 40, ordre: 'montee', genres: [] }

const nombre = (v) => (Number.isFinite(Number(v)) && v !== null && v !== '' ? Number(v) : null)
const borner = (v) => Math.min(1, Math.max(0, v))

/** Réserve brute de meloflow_reserve, lisible : liste de titres, ou null. */
export const lireReserve = (brut) => {
  if (!brut || typeof brut !== 'object' || !Array.isArray(brut.titres)) return null
  return brut.titres.filter((t) => t && typeof t.id === 'string').map((t) => ({
    id: t.id,
    nom: t.nom ?? 'Titre inconnu',
    artistes: Array.isArray(t.artistes) ? t.artistes : [],
    image: t.image ?? null,
    dureeMs: nombre(t.duree_ms) ?? 0,
    bpm: nombre(t.bpm) > 0 ? nombre(t.bpm) : null,
    volume: nombre(t.volume),
    genres: Array.isArray(t.genres) ? t.genres.filter((g) => typeof g === 'string') : [],
    annee: nombre(t.annee),
    like: t.like === true,
    n: nombre(t.n) ?? 0,
    nuit: nombre(t.nuit) ?? 0,
    recent: nombre(t.recent) ?? 0,
  }))
}

const contient = (genres, mots) => genres.some((g) => mots.some((m) => g.includes(m)))

/** Tendance du genre : 1 fort, 0 doux, null sans indice. */
const tendanceGenre = (genres) => {
  const fort = contient(genres, GENRES_FORTS)
  const doux = contient(genres, GENRES_DOUX)
  if (fort === doux) return null
  return fort ? 1 : 0
}

/**
 * Énergie brute d'un titre, de 0 à 1 : moyenne pondérée du volume, du BPM et de
 * la tendance du genre, sur les mesures connues. null sans volume ni BPM (le
 * genre seul ne suffit pas).
 */
export const energieBrute = (t) => {
  const mesures = []
  if (t.volume != null) mesures.push([POIDS.volume, borner((t.volume - VOLUME_MIN) / (VOLUME_MAX - VOLUME_MIN))])
  if (t.bpm != null) mesures.push([POIDS.bpm, borner((t.bpm - BPM_MIN) / (BPM_MAX - BPM_MIN))])
  if (mesures.length === 0) return null
  const genre = tendanceGenre(t.genres ?? [])
  if (genre != null) mesures.push([POIDS.genre, genre])
  const total = mesures.reduce((s, [p]) => s + p, 0)
  return mesures.reduce((s, [p, v]) => s + p * v, 0) / total
}

/**
 * Énergie de chaque titre en rang dans la bibliothèque (0 le plus calme, 100 le
 * plus fort) : chaque quart de la bibliothèque connue tombe dans un mood. Les
 * titres sans mesure gardent `energie: null`.
 */
export const avecEnergie = (titres) => {
  const connus = titres.map((t) => ({ t, e: energieBrute(t) })).filter((x) => x.e != null)
    .sort((a, b) => a.e - b.e || a.t.id.localeCompare(b.t.id))
  const rang = new Map()
  const n = connus.length
  connus.forEach(({ t }, i) => rang.set(t.id, n > 1 ? Math.round((i / (n - 1)) * 100) : 50))
  return titres.map((t) => ({ ...t, energie: rang.has(t.id) ? rang.get(t.id) : null }))
}

/** Vrai si le titre appartient à l'ambiance du mood (toujours vrai pour un mood d'énergie et Sur mesure). */
const dansAmbiance = (t, mood) => {
  if (mood === 'nuit') return t.nuit >= NUIT_MIN && t.nuit / Math.max(t.n, 1) >= PART_NUIT
  if (mood === 'love') return contient(t.genres, GENRES_LOVE)
  if (mood === 'oldschool') return t.annee != null && t.annee < ANNEE_OLD_SCHOOL
  return true
}

const dansSource = (t, source) => {
  if (source === 'likes') return t.like
  if (source === 'recent') return t.recent > 0
  return true
}

/** Plage d'énergie : [0, 100] laisse passer les titres sans énergie connue. */
const dansEnergie = (t, [bas, haut]) => {
  if (bas <= 0 && haut >= 100) return true
  return t.energie != null && t.energie >= bas && t.energie <= haut
}

const passeGenres = (t, genres) => !genres?.length || t.genres.some((g) => genres.includes(g))

/** Titres du mood dans la plage d'énergie et la source, avant le filtre des genres. */
export const titresDuMood = (titres, mood, { energie, source }) =>
  titres.filter((t) => dansAmbiance(t, mood) && dansSource(t, source) && dansEnergie(t, energie))

/** Genres proposés en filtre : ceux des titres du mood, du plus présent au moins présent, 8 au plus. */
export const genresProposes = (titres) => {
  const compte = new Map()
  for (const t of titres) for (const g of t.genres) compte.set(g, (compte.get(g) ?? 0) + 1)
  return [...compte.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 8).map(([g]) => g)
}

/** Préférence d'un titre : écoutes, un like compte pour deux écoutes. */
const preference = (t) => Math.log1p(t.n + (t.like ? 2 : 0))

/** Nombre pseudo-aléatoire stable de 0 à 1 pour un titre et une graine (ordre Mélangé). */
const hasard = (id, graine) => {
  let h = 2166136261
  for (const c of `${graine}:${id}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return ((h >>> 0) % 100000) / 100000
}

/** Titres au plus par artiste. */
export const MAX_PAR_ARTISTE = 2

const cleArtiste = (t) => t.artistes[0]?.id || t.artistes[0]?.nom || t.id

/**
 * Titres de la playlist : ceux du mood (genres choisis), les préférés d'abord
 * (écoutes et likes), avec un peu de hasard stable pour ne pas toujours donner les
 * mêmes, 2 par artiste au plus, sans les retirés ; puis dans l'ordre Montée
 * (énergie croissante, titres sans énergie à la fin) ou Mélangé.
 */
export const selectionner = (titres, mood, reglages, { retires = [], graine = 0 } = {}) => {
  const exclus = new Set(retires)
  const candidats = titresDuMood(titres, mood, reglages)
    .filter((t) => !exclus.has(t.id) && passeGenres(t, reglages.genres))
    .map((t) => ({ t, p: preference(t) + hasard(t.id, graine) * 0.8 }))
    .sort((a, b) => b.p - a.p || a.t.id.localeCompare(b.t.id))
  const parArtiste = new Map()
  const choisis = []
  for (const { t } of candidats) {
    if (choisis.length >= reglages.taille) break
    const cle = cleArtiste(t)
    const deja = parArtiste.get(cle) ?? 0
    if (deja >= MAX_PAR_ARTISTE) continue
    parArtiste.set(cle, deja + 1)
    choisis.push(t)
  }
  if (reglages.ordre === 'montee') {
    choisis.sort((a, b) => (a.energie == null) - (b.energie == null) || (a.energie ?? 0) - (b.energie ?? 0))
  } else {
    choisis.sort((a, b) => hasard(a.id, graine + 1) - hasard(b.id, graine + 1))
  }
  return choisis
}

/** « Meloflow · Énergique ». */
export const nomPlaylistMood = (id) => `Meloflow · ${moodDe(id)?.nom ?? id}`

/** Libellés de la plage d'énergie. */
export const PALIERS = ['Calme', 'Posé', 'Énergique', 'À fond']

/** « 512 titres dans cette plage », phrase sous le curseur. */
export const phraseEnergie = (n, sansEnergie) => {
  const base = `${n} titre${n > 1 ? 's' : ''} dans cette sélection`
  return sansEnergie > 0 ? `${base}, dont ${sansEnergie} sans énergie connue.` : `${base}.`
}

/** « Alpha Wann · 128 BPM » ou « Alpha Wann · liké ». */
export const sousLigneMood = (t) => {
  const artistes = t.artistes.map((a) => a?.nom).filter(Boolean).join(', ')
  const detail = t.bpm ? `${Math.round(t.bpm)} BPM` : t.like ? 'liké' : `${t.n} écoute${t.n > 1 ? 's' : ''}`
  return artistes ? `${artistes} · ${detail}` : detail
}

/** « 40 titres · 2 h 12 ». */
export const resumeMood = (titres) => {
  const n = titres.length
  return `${n} titre${n > 1 ? 's' : ''} · ${duree(titres.reduce((s, t) => s + (t.dureeMs || 0), 0))}`
}

/** « 214 titres » sur la carte d'un mood (avec ses réglages par défaut), ou null sans réserve. */
export const compteMood = (titres, id) => {
  if (!titres) return null
  const m = moodDe(id)
  const n = titresDuMood(titres, id, { energie: m.energie, source: 'tout' }).length
  return `${n} titre${n > 1 ? 's' : ''}`
}

/** Pochettes de la mosaïque : les 4 premières différentes. */
export const pochettesDe = (titres) => [...new Set(titres.map((t) => t.image).filter(Boolean))].slice(0, 4)
