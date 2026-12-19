// Statistiques de Meloflow, sans React : périodes, durées, séries et carte de chaleur.
// Testé par stats.test.js. Les calculs lourds sont en base (meloflow_stats).
import { GENRES } from './criteres.js'

export const TYPES = ['mois', 'annee', 'tout']

const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']
const MOIS_ABREGES = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.']
const MOIS_COURTS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D']
const nombre = new Intl.NumberFormat('fr-FR')

const deux = (n) => String(n).padStart(2, '0')

/** Date du jour à Paris, en « AAAA-MM-JJ ». */
export const aujourdhuiParis = (maintenant = Date.now()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(maintenant))

/** Période : { type, debut } (« AAAA-MM-01 », « AAAA-01-01 », ou null pour tout). */
export const periodeCourante = (type, aujourdhui) => {
  const [a, m] = aujourdhui.split('-')
  if (type === 'mois') return { type, debut: `${a}-${m}-01` }
  if (type === 'annee') return { type, debut: `${a}-01-01` }
  return { type: 'tout', debut: null }
}

/** Période voisine (sens -1 ou +1). Tout n'a pas de voisine. */
export const decaler = ({ type, debut }, sens) => {
  if (type === 'tout' || !debut) return { type, debut }
  const [a, m] = debut.split('-').map(Number)
  if (type === 'annee') return { type, debut: `${a + sens}-01-01` }
  const total = a * 12 + (m - 1) + sens
  return { type, debut: `${Math.floor(total / 12)}-${deux((total % 12) + 1)}-01` }
}

/**
 * Bornes de navigation : pas avant le mois ou l'année de la première écoute (ou la
 * période courante sans écoute), pas après la période courante.
 */
export const bornes = (periode, aujourdhui, premiere) => {
  if (periode.type === 'tout') return { avant: false, apres: false }
  const courante = periodeCourante(periode.type, aujourdhui)
  const origine = premiere ? periodeCourante(periode.type, premiere.slice(0, 10)) : courante
  return { avant: periode.debut > origine.debut, apres: periode.debut < courante.debut }
}

/** « Décembre 2026 », « 2026 », « Depuis le début ». */
export const libellePeriode = ({ type, debut }) => {
  if (type === 'tout' || !debut) return 'Depuis le début'
  const [a, m] = debut.split('-').map(Number)
  if (type === 'annee') return String(a)
  const nom = MOIS[m - 1]
  return `${nom[0].toUpperCase()}${nom.slice(1)} ${a}`
}

/**
 * Pastilles de la rangée de périodes (variante B du 19 décembre 2026), de la plus
 * récente à la plus ancienne : les mois d'une année puis l'année elle-même, et
 * ainsi de suite jusqu'à la première écoute, puis « Tout ». Les mois de l'année en
 * cours n'ont que leur nom ; les autres gardent l'année.
 */
export const periodesRangee = (aujourdhui, premiere) => {
  const courant = periodeCourante('mois', aujourdhui)
  const origine = premiere ? periodeCourante('mois', premiere.slice(0, 10)) : courant
  const anneeCourante = aujourdhui.slice(0, 4)
  const liste = []
  let p = courant
  while (p.debut >= origine.debut) {
    const annee = p.debut.slice(0, 4)
    const nom = MOIS[Number(p.debut.slice(5, 7)) - 1]
    const libelle = `${nom[0].toUpperCase()}${nom.slice(1)}${annee === anneeCourante ? '' : ` ${annee}`}`
    liste.push({ periode: p, libelle })
    const suivante = decaler(p, -1)
    if (suivante.debut.slice(0, 4) !== annee || suivante.debut < origine.debut) {
      liste.push({ periode: { type: 'annee', debut: `${annee}-01-01` }, libelle: annee })
    }
    p = suivante
  }
  liste.push({ periode: { type: 'tout', debut: null }, libelle: 'Tout' })
  return liste
}

/** Deux périodes identiques ? */
export const memePeriode = (a, b) => a.type === b.type && (a.debut ?? null) === (b.debut ?? null)

/** Libellé court de la période précédente, pour la comparaison : « nov. », « 2025 ». */
export const libellePrecedente = (periode) => {
  const p = decaler(periode, -1)
  if (p.type === 'annee') return p.debut.slice(0, 4)
  return MOIS_ABREGES[Number(p.debut.slice(5, 7)) - 1]
}

/** Durée lisible : « 38 h », « 3 h 12 », « 45 min », « 0 min ». */
export const duree = (ms, { court = false } = {}) => {
  const minutes = Math.round((Number(ms) || 0) / 60000)
  if (minutes < 60) return `${minutes} min`
  const h = Math.floor(minutes / 60)
  const reste = minutes % 60
  if (court || h >= 10) return `${nombre.format(Math.round(minutes / 60))} h`
  return reste ? `${h} h ${deux(reste)}` : `${h} h`
}

/** « +12 % », « -8 % », ou null sans base de comparaison. */
export const evolution = (ms, msPrec) => {
  const avant = Number(msPrec) || 0
  if (msPrec == null || avant <= 0) return null
  const pct = Math.round(((Number(ms) - avant) / avant) * 100)
  return `${pct > 0 ? '+' : ''}${pct} %`
}

/**
 * Série complète, trous à zéro : jours du mois, mois de l'année, ou années de la
 * première à la dernière. [{ cle, libelle, valeur (ms), courant }].
 */
export const serieComplete = ({ type, debut }, points, aujourdhui) => {
  const parCle = new Map((points ?? []).map((p) => [p.cle, Number(p.ms) || 0]))
  if (type === 'mois') {
    const [a, m] = debut.split('-').map(Number)
    const jours = new Date(Date.UTC(a, m, 0)).getUTCDate()
    return Array.from({ length: jours }, (_, i) => {
      const cle = `${a}-${deux(m)}-${deux(i + 1)}`
      return { cle, libelle: String(i + 1), valeur: parCle.get(cle) ?? 0, courant: cle === aujourdhui, futur: cle > aujourdhui }
    })
  }
  if (type === 'annee') {
    const a = debut.slice(0, 4)
    return MOIS_COURTS.map((l, i) => {
      const cle = `${a}-${deux(i + 1)}`
      return { cle, libelle: l, valeur: parCle.get(cle) ?? 0, courant: cle === aujourdhui.slice(0, 7), futur: cle > aujourdhui.slice(0, 7) }
    })
  }
  const annees = [...parCle.keys()].map(Number).filter(Number.isFinite)
  if (annees.length === 0) return []
  const fin = Number(aujourdhui.slice(0, 4))
  const out = []
  for (let a = Math.min(...annees); a <= fin; a += 1) {
    out.push({ cle: String(a), libelle: String(a), valeur: parCle.get(String(a)) ?? 0, courant: a === fin, futur: false })
  }
  return out
}

/** Repères sous la série : quelques libellés espacés. */
export const reperes = (serie) => {
  if (serie.length <= 12) return serie.map((p) => p.libelle)
  const pas = Math.ceil(serie.length / 5)
  return serie.map((p, i) => (i % pas === 0 || i === serie.length - 1 ? p.libelle : ''))
}

/** Grille 7 x 24 (lundi d'abord) d'intensités de 0 à 1, depuis [[jour ISO, heure, n]]. */
export const grilleChaleur = (points) => {
  const grille = Array.from({ length: 7 }, () => Array(24).fill(0))
  let max = 0
  for (const p of points ?? []) {
    if (!Array.isArray(p)) continue
    const [j, h, n] = p.map(Number)
    if (j >= 1 && j <= 7 && h >= 0 && h <= 23 && n > 0) {
      grille[j - 1][h] += n
      max = Math.max(max, grille[j - 1][h])
    }
  }
  return max > 0 ? grille.map((l) => l.map((n) => n / max)) : grille
}

/** Noms d'artistes d'un titre : « A, B ». */
export const nomsArtistes = (artistes) =>
  (Array.isArray(artistes) ? artistes : []).map((a) => a?.nom).filter(Boolean).join(', ')

/** Réponse de meloflow_stats, nombres convertis ; null si illisible. */
export const lireStats = (brut) => {
  if (!brut || typeof brut !== 'object' || !TYPES.includes(brut.type)) return null
  const n = (v) => Number(v) || 0
  return {
    type: brut.type,
    premiere: typeof brut.premiere === 'string' ? brut.premiere : null,
    ecoutes: n(brut.ecoutes),
    ms: n(brut.ms),
    msPrec: brut.ms_prec == null ? null : n(brut.ms_prec),
    titres: n(brut.titres),
    artistes: n(brut.artistes),
    decouvertes: n(brut.decouvertes),
    topTitres: (Array.isArray(brut.top_titres) ? brut.top_titres : []).map((t) => ({
      id: t.id, nom: t.nom, artistes: nomsArtistes(t.artistes), image: t.image ?? null, ecoutes: n(t.ecoutes), ms: n(t.ms),
    })),
    topArtistes: (Array.isArray(brut.top_artistes) ? brut.top_artistes : []).map((a) => ({
      nom: a.nom, image: a.image ?? null, ecoutes: n(a.ecoutes), ms: n(a.ms),
    })),
    serie: Array.isArray(brut.serie) ? brut.serie : [],
    chaleur: Array.isArray(brut.chaleur) ? brut.chaleur : [],
    genres: (Array.isArray(brut.genres) ? brut.genres : [])
      .filter((g) => typeof g?.nom === 'string')
      .map((g) => ({ nom: g.nom, ms: n(g.ms) })),
    genresMs: n(brut.genres_ms),
    tempo: (Array.isArray(brut.tempo) ? brut.tempo : [])
      .filter((t) => Array.isArray(t) && t.length === 2)
      .map(([tranche, nb]) => ({ tranche: n(tranche), n: n(nb) })),
    tempoEcoutes: n(brut.tempo_ecoutes),
    tempoMedian: brut.tempo_median == null ? null : n(brut.tempo_median),
  }
}

/**
 * Nom d'un genre : celui de la liste fermée du classement (« rap-fr » donne « Rap FR »,
 * les 12 genres du 19 décembre 2026), sinon le texte avec sa première lettre en capitale.
 */
export const nomGenre = (genre) => {
  if (!genre) return ''
  const connu = GENRES.find((g) => g.id === genre)
  return connu ? connu.nom : genre.charAt(0).toLocaleUpperCase('fr-FR') + genre.slice(1)
}

/**
 * Lignes de la section Genres : part du temps d'écoute classé où le genre
 * apparaît (un titre compte pour chacun de ses genres), et la part de l'écoute
 * classée. null si rien n'est classé.
 */
export const lignesGenres = (stats) => {
  if (!stats.genresMs || stats.genres.length === 0) return null
  return {
    lignes: stats.genres.slice(0, 6).map((g) => ({
      nom: nomGenre(g.nom),
      pct: Math.min(100, Math.round((g.ms / stats.genresMs) * 100)),
    })),
    classee: stats.ms > 0 ? Math.min(100, Math.round((stats.genresMs / stats.ms) * 100)) : 0,
  }
}

/** Tranches de 10 BPM de 60 à 200 (les autres rabattues aux bords), sans trou. */
export const barresTempo = (stats) => {
  if (stats.tempoEcoutes === 0) return null
  const MIN = 60
  const MAX = 190
  const parTranche = new Map()
  for (const { tranche, n } of stats.tempo) {
    const t = Math.min(MAX, Math.max(MIN, tranche))
    parTranche.set(t, (parTranche.get(t) ?? 0) + n)
  }
  const barres = []
  for (let t = MIN; t <= MAX; t += 10) barres.push({ tranche: t, n: parTranche.get(t) ?? 0 })
  return {
    barres,
    median: stats.tempoMedian,
    connu: stats.ecoutes > 0 ? Math.min(100, Math.round((stats.tempoEcoutes / stats.ecoutes) * 100)) : 0,
  }
}

/** Cellules du bandeau, en trois tiers : minutes d'écoute (avec l'évolution), titres, puis découvertes ou artistes pour Tout. */
export const cellulesBandeau = (stats, periode) => {
  const evo = periode.type === 'tout' ? null : evolution(stats.ms, stats.msPrec)
  const pct = stats.titres > 0 ? Math.round((stats.decouvertes / stats.titres) * 100) : 0
  return [
    { etiquette: 'Minutes', valeur: nombre.format(Math.round(stats.ms / 60000)), sous: evo ? `${evo} sur ${libellePrecedente(periode)}` : null },
    { etiquette: 'Titres', valeur: nombre.format(stats.titres), sous: `${nombre.format(stats.ecoutes)} écoute${stats.ecoutes > 1 ? 's' : ''}` },
    periode.type === 'tout'
      ? { etiquette: 'Artistes', valeur: nombre.format(stats.artistes), sous: null }
      : { etiquette: 'Nouveaux', valeur: nombre.format(stats.decouvertes), sous: `${pct} %` },
  ]
}
