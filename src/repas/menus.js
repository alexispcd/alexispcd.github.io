// Calculs purs de l'onglet Menus (jours en AAAA-MM-JJ, fuseau du téléphone).

import { joursEntre } from './plats.js'

export const MOMENTS = ['lunch', 'dinner']
export const JOURS_PASSES = 3
export const JOURS_A_VENIR = 14
export const PLACES_DEFAUT = 2

const JOURS = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam']
const MOMENT_LIBELLE = { lunch: 'midi', dinner: 'soir' }

const lireJour = (iso) => {
  const [a, m, j] = iso.split('-').map(Number)
  return new Date(Date.UTC(a, m - 1, j))
}
const ecrireJour = (date) => date.toISOString().slice(0, 10)

/** Jour décalé de n jours. */
export const ajouterJours = (iso, n) => {
  const d = lireJour(iso)
  d.setUTCDate(d.getUTCDate() + n)
  return ecrireJour(d)
}

/** Jours de la grille : 3 jours passés, aujourd'hui, puis 14 jours à venir. */
export const joursGrille = (aujourdhui) => {
  const jours = []
  for (let i = -JOURS_PASSES; i <= JOURS_A_VENIR; i += 1) jours.push(ajouterJours(aujourdhui, i))
  return jours
}

/** « Lun 7 ». */
export const libelleJour = (iso) => `${JOURS[lireJour(iso).getUTCDay()]} ${lireJour(iso).getUTCDate()}`

export const cle = (day, moment) => `${day}|${moment}`
export const lireCle = (c) => {
  const [day, moment] = c.split('|')
  return { day, moment }
}

/** Les clés de la grille, dans l'ordre (midi puis soir de chaque jour). */
export const clesDe = (jours) => jours.flatMap((d) => MOMENTS.map((m) => cle(d, m)))

/** Créneaux par clé. */
export const indexer = (creneaux) => Object.fromEntries(creneaux.map((c) => [cle(c.day, c.moment), c]))

export const occupees = (creneau) => (creneau?.parts ?? []).reduce((s, p) => s + p.portions, 0)
export const placesDe = (creneau) => creneau?.places ?? PLACES_DEFAUT
/** Places encore libres (0 pour un repas dehors). */
export const libres = (creneau) => (creneau?.eaten_out ? 0 : Math.max(0, placesDe(creneau) - occupees(creneau)))

/** Repas en cours ou à venir : midi jusqu'à 14 h, soir jusqu'à 21 h, puis demain midi. */
export const momentCourant = (aujourdhui, heure) => {
  if (heure < 14) return cle(aujourdhui, 'lunch')
  if (heure < 21) return cle(aujourdhui, 'dinner')
  return cle(ajouterJours(aujourdhui, 1), 'lunch')
}

/** Premier repas à partir de `depuis` qui a des parts, ou null. */
export const prochainRepas = (index, cles, depuis) => {
  const debut = cles.indexOf(depuis)
  if (debut < 0) return null
  return cles.slice(debut).find((c) => occupees(index[c]) > 0) ?? null
}

/** « Ce midi », « Demain soir », « Mer 9 soir ». */
export const quand = (c, aujourdhui) => {
  const { day, moment } = lireCle(c)
  const m = MOMENT_LIBELLE[moment]
  const ecart = joursEntre(aujourdhui, day)
  if (ecart === 0) return `Ce ${m}`
  if (ecart === 1) return `Demain ${m}`
  return `${libelleJour(day)} ${m}`
}

/** « Lun 7 midi ». */
export const libelleRepas = (c) => {
  const { day, moment } = lireCle(c)
  return `${libelleJour(day)} ${MOMENT_LIBELLE[moment]}`
}

/**
 * Répartition proposée de `parts` sur les places libres, repas après repas, à partir
 * de `depuis` (jamais avant `premier`) : { [clé]: parts }.
 */
export const proposer = (index, cles, parts, depuis, premier) => {
  const alloc = {}
  let reste = parts
  const debut = Math.max(cles.indexOf(depuis), cles.indexOf(premier), 0)
  for (let i = debut; i < cles.length && reste > 0; i += 1) {
    const n = Math.min(libres(index[cles[i]]), reste)
    if (n > 0) {
      alloc[cles[i]] = n
      reste -= n
    }
  }
  return alloc
}

export const somme = (alloc) => Object.values(alloc).reduce((s, n) => s + n, 0)

/** Répartition en placements pour meal_place_portions, dans l'ordre des repas. */
export const placementsDe = (alloc, cles) => cles
  .filter((c) => alloc[c] > 0)
  .map((c) => ({ ...lireCle(c), portions: alloc[c] }))

const parts = (n) => `${n} part${n > 1 ? 's' : ''}`

const placeesTexte = (n) => (n === 0 ? 'Aucune part placée' : `${parts(n)} placée${n > 1 ? 's' : ''}`)

/**
 * Ligne du bandeau de placement. Plat du congélateur : « 1 part placée sur 5, les 4
 * autres restent au congélateur ». Plat cuisiné : « 4 parts placées ».
 */
export const piedPlacement = ({ total, placees, source }) => {
  if (source !== 'freezer') return placeesTexte(placees)
  const debut = `${placeesTexte(placees)} sur ${total}`
  const reste = total - placees
  if (reste <= 0) return debut
  return reste === 1
    ? `${debut}, la dernière reste au congélateur`
    : `${debut}, les ${reste} autres restent au congélateur`
}

/** Un repas peut recevoir des parts : à partir du repas courant, et avec de la place. */
export const ouvertAuPlacement = (index, cles, c, premier) => cles.indexOf(c) >= Math.max(cles.indexOf(premier), 0)
  && libres(index[c]) > 0

/**
 * Une part de plus sur un repas, si sa place et le plafond le permettent (`plafond` :
 * parts disponibles d'un plat du congélateur, null pour un plat cuisiné). Renvoie
 * l'allocation inchangée sinon.
 */
export const plusUnePart = (alloc, index, c, plafond = null) => {
  if ((alloc[c] ?? 0) >= libres(index[c])) return alloc
  if (plafond != null && somme(alloc) >= plafond) return alloc
  return { ...alloc, [c]: (alloc[c] ?? 0) + 1 }
}

/** Une part de moins sur un repas (le repas sort de l'allocation à zéro). */
export const moinsUnePart = (alloc, c) => {
  if (!alloc[c]) return alloc
  const suivant = { ...alloc, [c]: alloc[c] - 1 }
  if (suivant[c] <= 0) delete suivant[c]
  return suivant
}

/** Parts au congélateur d'un plat, retirées des lots les plus anciens d'abord. */
export const sortirDesLots = (lots, dishId, n) => {
  const ordre = lots
    .filter((l) => l.dish_id === dishId)
    .sort((a, b) => (a.frozen_on === b.frozen_on
      ? String(a.created_at ?? '').localeCompare(String(b.created_at ?? ''))
      : a.frozen_on.localeCompare(b.frozen_on)))
  let reste = n
  const changes = {}
  for (const l of ordre) {
    if (reste === 0) break
    const pris = Math.min(l.portions, reste)
    changes[l.id] = l.portions - pris
    reste -= pris
  }
  return lots
    .map((l) => (l.id in changes ? { ...l, portions: changes[l.id] } : l))
    .filter((l) => l.portions > 0)
}

/**
 * Échange le contenu de deux repas sans heurter l'unicité (repas, plat, source) :
 * un même plat de même source des deux côtés garde sa ligne et échange ses parts.
 * Renvoie { versB: [ids de A], versA: [ids de B], communs: [{ idA, idB, partsA, partsB }] }.
 */
export const planEchange = (partsA, partsB) => {
  const cleP = (p) => `${p.dish_id}|${p.source}`
  const dansB = new Map(partsB.map((p) => [cleP(p), p]))
  const dansA = new Map(partsA.map((p) => [cleP(p), p]))
  const communs = partsA
    .filter((p) => dansB.has(cleP(p)))
    .map((p) => ({ idA: p.id, idB: dansB.get(cleP(p)).id, partsA: p.portions, partsB: dansB.get(cleP(p)).portions }))
  return {
    versB: partsA.filter((p) => !dansB.has(cleP(p))).map((p) => p.id),
    versA: partsB.filter((p) => !dansA.has(cleP(p))).map((p) => p.id),
    communs,
  }
}

const personnes = (n) => `${n} personne${n > 1 ? 's' : ''}`

/** Sous-titre de la feuille d'un repas : « 3 parts pour 2 personnes ». */
export const resumeRepas = (creneau) => `${parts(occupees(creneau))} pour ${personnes(placesDe(creneau))}`

/** Sous-ligne d'un plat dans un repas : « 2 parts du congélateur », « 4 parts ». */
export const ligneDePart = (p) => `${parts(p.portions)}${p.source === 'freezer' ? ' du congélateur' : ''}`

/** Titre du choix pour une part du congélateur supprimée d'un repas. */
export const titreRetrait = (p) => `Supprimer ${p.nom} : que ${p.portions > 1 ? `deviennent ses ${p.portions} parts` : 'devient sa part'} du congélateur ?`

/**
 * Confirmation de « Dehors » sur un repas qui a des plats : les plats sont
 * retirés, les parts congelées retournent au congélateur.
 */
export const phraseDehors = (liste) => {
  const congelees = liste.filter((p) => p.source === 'freezer').length
  const cuisinees = liste.length - congelees
  const un = liste.length === 1
  let suite = ''
  if (congelees && cuisinees) suite = ' Les parts du congélateur y retournent.'
  else if (congelees) suite = ` ${un ? 'Ses' : 'Leurs'} parts retournent au congélateur.`
  return `${un ? 'Le plat prévu sera retiré' : `Les ${liste.length} plats prévus seront retirés`} de ce repas.${suite}`
}
