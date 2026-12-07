// Calculs purs de l'onglet Plats (jours en AAAA-MM-JJ, fuseau du téléphone).

const MS_JOUR = 86400000
const jourUTC = (iso) => {
  const [a, m, j] = iso.split('-').map(Number)
  return Date.UTC(a, m - 1, j)
}
/** Jours écoulés entre deux dates AAAA-MM-JJ. */
export const joursEntre = (de, a) => Math.round((jourUTC(a) - jourUTC(de)) / MS_JOUR)

/** Nom normalisé pour comparer et chercher : minuscules, sans accents, œ en oe, espaces réduits. */
export const normaliser = (nom) => (nom || '')
  .toLowerCase()
  .replace(/œ/g, 'oe').replace(/æ/g, 'ae')
  .normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/\s+/g, ' ')
  .trim()

/** Première lettre en majuscule (nom proposé depuis la recherche). */
export const majuscule = (texte) => {
  const t = (texte || '').trim()
  return t ? t[0].toUpperCase() + t.slice(1) : ''
}

/** Parts au congélateur par plat : { [dishId]: total }. */
export const stockParPlat = (lots) => {
  const stock = {}
  for (const l of lots) stock[l.dish_id] = (stock[l.dish_id] ?? 0) + l.portions
  return stock
}

/** Dernière fois qu'un plat cuisiné a été mangé, jour passé seulement : { [dishId]: jour }. */
export const dernieresFois = (parts, aujourdhui) => {
  const dernieres = {}
  for (const p of parts) {
    if (p.day >= aujourdhui) continue
    if (!dernieres[p.dish_id] || p.day > dernieres[p.dish_id]) dernieres[p.dish_id] = p.day
  }
  return dernieres
}

/** « Jamais fait », « cette semaine », « il y a 3 sem. ». */
export const ilYa = (jour, aujourdhui) => {
  if (!jour) return 'Jamais fait'
  const semaines = Math.floor(joursEntre(jour, aujourdhui) / 7)
  return semaines < 1 ? 'cette semaine' : `il y a ${semaines} sem.`
}

/**
 * Plats à montrer : pas archivés, filtrés par la recherche (et par le congélateur si
 * demandé), du moins récemment fait au plus récent, jamais faits en tête, puis par nom.
 */
export const platsVisibles = (plats, { recherche = '', congelateurSeul = false, stock = {}, dernieres = {} } = {}) => {
  const q = normaliser(recherche)
  return plats
    .filter((p) => !p.archived)
    .filter((p) => !congelateurSeul || (stock[p.id] ?? 0) > 0)
    .filter((p) => !q || normaliser(p.name).includes(q))
    .sort((a, b) => {
      const da = dernieres[a.id] ?? ''
      const db = dernieres[b.id] ?? ''
      return da === db ? a.name.localeCompare(b.name, 'fr') : da.localeCompare(db)
    })
}

/** Plats archivés qui répondent à la recherche, par nom. */
export const platsArchives = (plats, recherche = '') => {
  const q = normaliser(recherche)
  return plats
    .filter((p) => p.archived && (!q || normaliser(p.name).includes(q)))
    .sort((a, b) => a.name.localeCompare(b.name, 'fr'))
}

/** Un autre plat porte déjà ce nom (archivé compris). */
export const nomPris = (plats, nom, saufId = null) => {
  const n = normaliser(nom)
  return Boolean(n) && plats.some((p) => p.id !== saufId && normaliser(p.name) === n)
}

export const ANCIEN_JOURS = 90

/** Ancienneté du plus vieux lot : « Congelé depuis 5 j », « 3 sem. », « 4 mois » ; null sans lot. */
export const anciennete = (lots, aujourdhui) => {
  if (!lots.length) return null
  const plusVieux = lots.reduce((a, l) => (l.frozen_on < a ? l.frozen_on : a), lots[0].frozen_on)
  const jours = Math.max(0, joursEntre(plusVieux, aujourdhui))
  const texte = jours < 7 ? `${jours} j` : jours < 60 ? `${Math.round(jours / 7)} sem.` : `${Math.round(jours / 30)} mois`
  return { texte: `Congelé depuis ${texte}`, ancien: jours > ANCIEN_JOURS }
}

/**
 * Écritures pour porter le stock d'un plat à `cible` parts : en plus, un nouveau lot du
 * jour ; en moins, retirées des lots les plus anciens d'abord, comme une sortie.
 * Renvoie { ajout: { portions } | null, modifs: [{ id, portions }], suppressions: [id] }.
 */
export const corrigerLots = (lots, cible) => {
  const tries = [...lots].sort((a, b) => a.frozen_on.localeCompare(b.frozen_on) || (a.created_at ?? '').localeCompare(b.created_at ?? ''))
  const total = tries.reduce((s, l) => s + l.portions, 0)
  const resultat = { ajout: null, modifs: [], suppressions: [] }
  if (cible > total) resultat.ajout = { portions: cible - total }
  let aRetirer = Math.max(0, total - cible)
  for (const l of tries) {
    if (aRetirer === 0) break
    if (l.portions <= aRetirer) {
      resultat.suppressions.push(l.id)
      aRetirer -= l.portions
    } else {
      resultat.modifs.push({ id: l.id, portions: l.portions - aRetirer })
      aRetirer = 0
    }
  }
  return resultat
}

/** « 2 parts », « 1 part ». */
export const parts = (n) => `${n} part${n > 1 ? 's' : ''}`
