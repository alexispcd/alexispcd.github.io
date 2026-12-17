// Playlist du mois de Meloflow (lot M3), sans React : score des candidats lus par
// meloflow_candidats, sélection selon les réglages, textes. Testé par playlist.test.js.

import { decaler, duree, libellePeriode } from './stats.js'

export const MODES = ['signature', 'plus']
export const TAILLES = [20, 30, 50]
export const ORDRES = ['vecu', 'score', 'tempo']

export const REGLAGES_DEFAUT = { mode: 'signature', taille: 30, ordre: 'vecu', maxArtiste: true, sansPrecedente: false, genres: [] }

/** Titres au plus par artiste quand le réglage est actif. */
export const MAX_PAR_ARTISTE = 2

/** Bonus d'un titre découvert dans le mois (mode Signature). */
const BONUS_DECOUVERTE = 1.3
/** Points d'un like posé dans le mois. */
const POINTS_LIKE = 1.5
/** Score d'un titre liké dans le mois sans écoute : après les titres écoutés. */
const SCORE_LIKE_SEUL = 0.5
/** Une écoute passée (skip, export seulement) retire une demi-écoute. */
const POIDS_PASSE = 0.5

const nombre = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0)

/** Premier artiste d'un titre (clé du plafond par artiste) : id, sinon nom. */
const cleArtiste = (t) => {
  const a = Array.isArray(t.artistes) ? t.artistes[0] : null
  return a?.id || a?.nom || t.id
}

/** « Alpha Wann, Nekfeu » depuis [{ id, nom }]. */
export const nomsDe = (artistes) => (Array.isArray(artistes) ? artistes : [])
  .map((a) => a?.nom).filter(Boolean).join(', ')

/**
 * Réponse brute de meloflow_candidats, lisible : { mois, premiere, premierLike,
 * moisActifs, ecoutes, likes, candidats, playlist, precedente }, ou null.
 */
export const lireCandidats = (brut) => {
  if (!brut || typeof brut !== 'object' || !Array.isArray(brut.candidats)) return null
  return {
    mois: String(brut.mois ?? '').slice(0, 10),
    premiere: brut.premiere ?? null,
    premierLike: brut.premier_like ?? null,
    moisActifs: nombre(brut.mois_actifs),
    ecoutes: nombre(brut.ecoutes),
    likes: nombre(brut.likes),
    candidats: brut.candidats.filter((c) => c && typeof c.id === 'string').map((c) => ({
      id: c.id,
      nom: c.nom ?? 'Titre inconnu',
      artistes: Array.isArray(c.artistes) ? c.artistes : [],
      image: c.image ?? null,
      dureeMs: nombre(c.duree_ms),
      n: nombre(c.n),
      ms: nombre(c.ms),
      passes: nombre(c.passes),
      autres: nombre(c.autres),
      premiere: c.premiere ?? null,
      decouverte: c.decouverte === true,
      likeLe: c.like_le ?? null,
      bpm: Number(c.bpm) > 0 ? Number(c.bpm) : null,
      genres: Array.isArray(c.genres) ? c.genres.filter((g) => typeof g === 'string') : [],
    })),
    playlist: brut.playlist ? {
      spotifyId: brut.playlist.spotify_id,
      nom: brut.playlist.nom,
      titres: Array.isArray(brut.playlist.titres) ? brut.playlist.titres : [],
      reglages: brut.playlist.reglages ?? {},
      majLe: brut.playlist.maj_le ?? null,
    } : null,
    precedente: brut.precedente ? {
      mois: String(brut.precedente.mois ?? '').slice(0, 10),
      titres: Array.isArray(brut.precedente.titres) ? brut.precedente.titres : [],
    } : null,
  }
}

/**
 * Score et étiquette de chaque candidat.
 * - Les plus écoutés : écoutes du mois (moins une demi-écoute par passage).
 * - Signature : ces écoutes, pondérées par leur poids face à l'habitude du titre
 *   (écoutes par mois hors de ce mois) : un favori de toujours pèse moins qu'un
 *   titre qui a marqué ce mois-là. Bonus aux découvertes du mois.
 * - Un like du mois ajoute des points ; un titre liké sans écoute passe après.
 * Étiquette : « Nouveau » (découvert ce mois-ci, si l'historique commence avant),
 * « Liké » (like du mois), « Signature » (écouté 3 fois plus que d'habitude, mode
 * Signature), sinon null.
 */
export const noter = (donnees, mode) => {
  const { candidats, moisActifs, premiere, mois } = donnees
  const historiqueAvant = Boolean(premiere && mois && premiere.slice(0, 10) < mois)
  return candidats.map((c) => {
    const base = Math.max(c.n - POIDS_PASSE * c.passes, 0)
    const habitude = moisActifs > 0 ? c.autres / moisActifs : 0
    let score
    if (c.n === 0) {
      score = c.likeLe ? SCORE_LIKE_SEUL : 0
    } else if (mode === 'signature') {
      score = base * (base / (base + habitude))
      if (c.decouverte && historiqueAvant) score *= BONUS_DECOUVERTE
      if (c.likeLe) score += POINTS_LIKE
    } else {
      score = base + (c.likeLe ? POINTS_LIKE / 10 : 0)
    }
    let etiquette = null
    if (c.n > 0 && c.decouverte && historiqueAvant) etiquette = 'Nouveau'
    else if (c.likeLe) etiquette = 'Liké'
    else if (mode === 'signature' && habitude > 0 && base >= 3 && base >= 3 * habitude) etiquette = 'Signature'
    return { ...c, score, etiquette }
  })
}

const parScore = (a, b) => b.score - a.score || b.n - a.n || b.ms - a.ms || a.nom.localeCompare(b.nom)

const instant = (c) => c.premiere ?? c.likeLe ?? ''

/**
 * Genres du mois pour le filtre : ceux des candidats écoutés, du plus écouté au
 * moins écouté (écoutes du mois), 8 au plus.
 */
export const genresDuMois = (candidats) => {
  const poids = new Map()
  for (const c of candidats) {
    for (const g of c.genres ?? []) poids.set(g, (poids.get(g) ?? 0) + Math.max(c.n, c.likeLe ? 1 : 0))
  }
  return [...poids.entries()].filter(([, p]) => p > 0).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 8).map(([g]) => g)
}

/** Vrai si le titre passe le filtre : aucun genre choisi, titre sans genre connu, ou un genre en commun. */
const passeGenres = (c, genres) => !genres?.length || !c.genres?.length || c.genres.some((g) => genres.includes(g))

/** Ordre Tempo : du plus calme au plus rapide, les titres sans BPM à la fin (dans l'ordre du score). */
const parTempo = (a, b) => (a.bpm == null) - (b.bpm == null) || (a.bpm ?? 0) - (b.bpm ?? 0) || parScore(a, b)

/**
 * Titres de la playlist : les mieux notés (score > 0) des genres choisis (un titre
 * sans genre connu reste proposé), sans les retirés ni ceux de la playlist du mois
 * d'avant si demandé, 2 par artiste au plus si demandé, dans l'ordre vécu
 * (première écoute du mois, sinon le like), du score ou du tempo.
 */
export const selectionner = (notes, { taille, ordre, maxArtiste, sansPrecedente, genres }, { retires = [], precedente = [] } = {}) => {
  const exclus = new Set([...retires, ...(sansPrecedente ? precedente : [])])
  const parArtiste = new Map()
  const choisis = []
  for (const c of [...notes].sort(parScore)) {
    if (choisis.length >= taille) break
    if (c.score <= 0 || exclus.has(c.id) || !passeGenres(c, genres)) continue
    const cle = cleArtiste(c)
    const deja = parArtiste.get(cle) ?? 0
    if (maxArtiste && deja >= MAX_PAR_ARTISTE) continue
    parArtiste.set(cle, deja + 1)
    choisis.push(c)
  }
  if (ordre === 'vecu') choisis.sort((a, b) => instant(a).localeCompare(instant(b)) || parScore(a, b))
  if (ordre === 'tempo') choisis.sort(parTempo)
  return choisis
}

/** « Meloflow · Novembre 2026 ». */
export const nomPlaylist = (mois) => `Meloflow · ${libellePeriode({ type: 'mois', debut: mois })}`

/** « Novembre » et « 2026 », pour la pochette. */
export const lignesPochette = (mois) => {
  const [nom, annee] = libellePeriode({ type: 'mois', debut: mois }).split(' ')
  return [nom, annee]
}

/** « 30 titres · 1 h 52 ». */
export const resumeSelection = (titres) => {
  const total = titres.reduce((s, t) => s + (t.dureeMs || 0), 0)
  const n = titres.length
  return `${n} titre${n > 1 ? 's' : ''} · ${duree(total)}`
}

/** « Alpha Wann · 14 écoutes », « Kavinsky · liké ce mois-ci », « Hamza · 135 BPM » en ordre Tempo. */
export const sousLigne = (t, ordre) => {
  const artistes = nomsDe(t.artistes)
  const detail = ordre === 'tempo'
    ? (t.bpm ? `${Math.round(t.bpm)} BPM` : 'BPM inconnu')
    : t.n > 0 ? `${t.n} écoute${t.n > 1 ? 's' : ''}` : 'liké ce mois-ci'
  return artistes ? `${artistes} · ${detail}` : detail
}

/** Phrase sous l'ordre : « Du plus calme au plus rapide. 7 titres sans BPM connu : à la fin. » */
export const phraseOrdre = (ordre, titres) => {
  if (ordre === 'vecu') return 'Dans l\'ordre où tu les as découverts'
  if (ordre === 'score') return 'Les mieux notés d\'abord'
  const sans = titres.filter((t) => t.bpm == null).length
  if (sans === 0) return 'Du plus calme au plus rapide.'
  return `Du plus calme au plus rapide. ${sans} titre${sans > 1 ? 's' : ''} sans BPM connu : à la fin.`
}

/** Pochettes de la mosaïque : les 4 premières pochettes différentes. */
export const pochettesDe = (titres) => [...new Set(titres.map((t) => t.image).filter(Boolean))].slice(0, 4)

/** Mois en « AAAA-MM-01 » depuis « AAAA-MM » (adresse), ou null. */
export const moisDepuisAdresse = (texte) => (/^\d{4}-(0[1-9]|1[0-2])$/.test(texte ?? '') ? `${texte}-01` : null)

/** « AAAA-MM » d'un mois « AAAA-MM-01 ». */
export const adresseDuMois = (mois) => mois.slice(0, 7)

/**
 * Bornes de navigation d'un mois : pas avant le mois de la première écoute ou du
 * premier like, pas après le mois en cours.
 */
export const bornesMois = (mois, aujourdhui, { premiere, premierLike }) => {
  const courant = `${aujourdhui.slice(0, 7)}-01`
  const origines = [premiere, premierLike].filter(Boolean).map((d) => `${d.slice(0, 7)}-01`).sort()
  const origine = origines[0] ?? courant
  return { avant: mois > origine, apres: mois < courant }
}

/** Mois voisin d'un mois « AAAA-MM-01 ». */
export const moisVoisin = (mois, sens) => decaler({ type: 'mois', debut: mois }, sens).debut

/** « Déjà dans la playlist d'octobre » pour le réglage « Sans les titres du mois d'avant ». */
export const phrasePrecedente = (precedente) => {
  if (!precedente) return 'Aucune playlist le mois d\'avant'
  const nom = libellePeriode({ type: 'mois', debut: precedente.mois }).split(' ')[0].toLowerCase()
  return /^[aeiouéè]/.test(nom) ? `Déjà dans la playlist d'${nom}` : `Déjà dans la playlist de ${nom}`
}

/** Phrase sous la carte de l'accueil : « Créée · 30 titres » ou « À créer ». */
export const etatPlaylist = (playlist) => {
  if (!playlist) return 'À créer'
  const n = playlist.titres?.length ?? 0
  return `Créée · ${n} titre${n > 1 ? 's' : ''}`
}

/** Lien Spotify d'une playlist. */
export const lienSpotify = (spotifyId) => `https://open.spotify.com/playlist/${spotifyId}`
