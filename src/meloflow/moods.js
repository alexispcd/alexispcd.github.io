// Playlists par mood et par moment de Meloflow (maquette validée le 18 décembre
// 2026), sans React : lecture de la réserve, filtres, sélection, textes. Chaque
// titre est classé par un modèle (énergie, moods, moments, genres, confiance) ;
// une valeur modifiée à la main l'emporte (meloflow_reserve). Testé par
// moods.test.js.

import { duree } from './stats.js'
import { MOMENTS, MOODS, SEUIL_CONFIANCE, entreeDe } from './criteres.js'

export const TAILLES = [20, 40, 60]

export const REGLAGES_DEFAUT = { energie: [0, 100], taille: 40, ordre: 'montee' }

/** Titres au plus par artiste. */
export const MAX_PAR_ARTISTE = 2

const nombre = (v) => (Number.isFinite(Number(v)) && v !== null && v !== '' ? Number(v) : null)
const chaines = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [])

/** Classement lu de la réserve, ou null s'il manque ou est illisible. */
const lireClasse = (c) => {
  if (!c || typeof c !== 'object') return null
  const energie = nombre(c.energie)
  const moods = chaines(c.moods)
  if (energie === null || moods.length === 0) return null
  return {
    energie,
    moods,
    moments: chaines(c.moments),
    genres: chaines(c.genres),
    confiance: nombre(c.confiance),
    connu: c.connu === true,
    perso: c.perso === true,
  }
}

/** Réserve brute de meloflow_reserve, lisible : liste de titres, ou null. */
export const lireReserve = (brut) => {
  if (!brut || typeof brut !== 'object' || !Array.isArray(brut.titres)) return null
  return brut.titres.filter((t) => t && typeof t.id === 'string').map((t) => ({
    id: t.id,
    nom: t.nom ?? 'Titre inconnu',
    artistes: Array.isArray(t.artistes) ? t.artistes : [],
    image: t.image ?? null,
    dureeMs: nombre(t.duree_ms) ?? 0,
    annee: nombre(t.annee),
    like: t.like === true,
    n: nombre(t.n) ?? 0,
    classe: lireClasse(t.classe),
  }))
}

/** Titre classé par le modèle avec une confiance basse, ni modifié ni validé à la main. */
export const aVerifier = (t) => Boolean(t.classe && !t.classe.perso && t.classe.confiance != null && t.classe.confiance < SEUIL_CONFIANCE)

/** Préférence d'un titre : écoutes, un like compte pour deux écoutes. */
const preference = (t) => Math.log1p(t.n + (t.like ? 2 : 0))

/** « Hamza », « Ninho, Niska ». */
export const nomsArtistes = (t) => t.artistes.map((a) => a?.nom).filter(Boolean).join(', ')

const comparable = (texte) => texte.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

/**
 * Liste de l'onglet Titres : les titres qui répondent à la recherche (nom ou
 * artiste, sans accent ni casse), les plus écoutés d'abord.
 */
export const listeTitres = (titres, recherche = '') => {
  const q = comparable(recherche.trim())
  const trouves = q ? titres.filter((t) => comparable(`${t.nom} ${nomsArtistes(t)}`).includes(q)) : titres
  return [...trouves].sort((a, b) => preference(b) - preference(a) || a.nom.localeCompare(b.nom, 'fr'))
}

/** Nombre de titres classés de chaque mood et de chaque moment. */
export const comptes = (titres) => {
  const moods = new Map()
  const moments = new Map()
  for (const t of titres) {
    if (!t.classe) continue
    for (const m of t.classe.moods) moods.set(m, (moods.get(m) ?? 0) + 1)
    for (const m of t.classe.moments) moments.set(m, (moments.get(m) ?? 0) + 1)
  }
  return { moods, moments }
}

/** Moods de l'onglet Playlists : les plus présents d'abord (ordre de la liste à égalité, et sans réserve). */
export const moodsTries = (titres) => {
  if (!titres) return MOODS
  const { moods } = comptes(titres)
  return MOODS.map((m, i) => ({ m, i })).sort((a, b) => (moods.get(b.m.id) ?? 0) - (moods.get(a.m.id) ?? 0) || a.i - b.i).map((x) => x.m)
}

/** Moods montrés avant « Tous les moods ». */
export const MOODS_VISIBLES = 8

/** Réglages de départ d'une entrée (mood, moment ou sur mesure). */
export const reglagesDeDepart = (id) => {
  const e = entreeDe(id)
  return { ...REGLAGES_DEFAUT, moods: e?.moods ?? [], moments: e?.moments ?? [] }
}

/**
 * Titres qui répondent aux réglages : classés, avec un des moods choisis (s'il y
 * en a), un des moments choisis (s'il y en a), et l'énergie dans la plage.
 */
export const titresFiltres = (titres, { moods = [], moments = [], energie = [0, 100] }) => titres.filter((t) => {
  const c = t.classe
  if (!c) return false
  if (moods.length > 0 && !c.moods.some((m) => moods.includes(m))) return false
  if (moments.length > 0 && !c.moments.some((m) => moments.includes(m))) return false
  return c.energie >= energie[0] && c.energie <= energie[1]
})

/** Nombre pseudo-aléatoire stable de 0 à 1 pour un titre et une graine (ordre Mélangé). */
const hasard = (id, graine) => {
  let h = 2166136261
  for (const c of `${graine}:${id}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return ((h >>> 0) % 100000) / 100000
}

const cleArtiste = (t) => t.artistes[0]?.id || t.artistes[0]?.nom || t.id

/**
 * Titres de la playlist : ceux qui répondent aux réglages, les préférés d'abord
 * (écoutes et likes), avec un peu de hasard stable pour ne pas toujours donner les
 * mêmes, 2 par artiste au plus, sans les retirés ; puis dans l'ordre Montée
 * (énergie croissante) ou Mélangé.
 */
export const selectionner = (titres, reglages, { retires = [], graine = 0 } = {}) => {
  const exclus = new Set(retires)
  const candidats = titresFiltres(titres, reglages)
    .filter((t) => !exclus.has(t.id))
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
  if (reglages.ordre === 'montee') choisis.sort((a, b) => a.classe.energie - b.classe.energie || a.id.localeCompare(b.id))
  else choisis.sort((a, b) => hasard(a.id, graine + 1) - hasard(b.id, graine + 1))
  return choisis
}

/** Nom de l'entrée : « Mélancolique », « Nuit », « Sur mesure ». */
export const nomEntree = (id) => entreeDe(id)?.nom ?? id

/** « Meloflow · Mélancolique » (nom de la playlist sur Spotify). */
export const nomPlaylistMood = (id) => `Meloflow · ${nomEntree(id)}`

/** « 40 titres, 2 h 12 ». */
export const resumeMood = (titres) => {
  const n = titres.length
  return `${n} titre${n > 1 ? 's' : ''}, ${duree(titres.reduce((s, t) => s + (t.dureeMs || 0), 0))}`
}

/** Pochettes de la mosaïque : les 4 premières différentes. */
export const pochettesDe = (titres) => [...new Set(titres.map((t) => t.image).filter(Boolean))].slice(0, 4)

/** Remplace le classement d'un titre dans la réserve (après une modification à la main). */
export const avecClasse = (titres, id, classe) => titres.map((t) => (t.id === id ? { ...t, classe } : t))

export { MOMENTS, MOODS }
