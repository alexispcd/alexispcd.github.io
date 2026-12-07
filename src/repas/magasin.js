import { useSyncExternalStore } from 'react'
import supabase from '../lib/supabase'
import { jourLocal } from '../lib/dates'
import { estErreurReseau } from '../lib/reseau'
import * as db from './donnees'
import { corrigerLots, dernieresFois, normaliser } from './plats'
import { JOURS_PASSES, ajouterJours, cle, indexer, lireCle, planEchange, sortirDesLots } from './menus'
import { rejouer } from './rejouer'
import { ecrireCle, lireCle as lireLocal } from './stockage'

// Données du foyer gardées en mémoire et partagées par les onglets. Chaque écriture
// est appliquée tout de suite à l'écran, puis envoyée sous forme d'opérations
// (donnees.js). Sans réseau, les opérations attendent dans une file gardée dans
// IndexedDB et repartent dans l'ordre au retour du réseau ; rien n'est affiché.
// Un refus du serveur remet l'état d'avant et l'erreur remonte à l'appelant (Message).
// Les changements de l'autre membre arrivent par Realtime et s'allument un instant.

const VIDE = {
  foyerId: null, plats: [], lots: [], dernieres: {}, aCuisiner: [], creneaux: [], rayons: [], articles: [],
  connus: [], surbrillance: {}, charge: false,
}
let etat = VIDE
const abonnes = new Set()

const publier = (suivant) => {
  etat = suivant
  abonnes.forEach((f) => f())
  garderCopie()
}

const abonner = (f) => {
  abonnes.add(f)
  return () => abonnes.delete(f)
}

export const useMagasin = () => useSyncExternalStore(abonner, () => etat)

export const aujourdhui = () => jourLocal(new Date())

/** Heure locale du moment (0 à 23), pour le repas en cours. */
export const heure = () => new Date().getHours()

// ── Copie locale (ouverture sans réseau) ──────────────────────────────────────

const COPIE = 'copie'
let contexte = null // { userId, acces, foyer } du compte ouvert
let minuterieCopie = null

const DONNEES = ['plats', 'lots', 'dernieres', 'aCuisiner', 'creneaux', 'rayons', 'articles', 'connus']

const garderCopie = () => {
  if (!contexte || !etat.charge) return
  clearTimeout(minuterieCopie)
  minuterieCopie = setTimeout(() => {
    const donnees = Object.fromEntries(DONNEES.map((k) => [k, etat[k]]))
    ecrireCle(COPIE, { ...contexte, donnees })
  }, 400)
}

/** Dernière copie du compte, pour ouvrir l'app sans réseau, ou null. */
export const lireCopie = async (userId) => {
  const copie = await lireLocal(COPIE)
  return copie?.userId === userId ? copie : null
}

// ── File d'écritures ──────────────────────────────────────────────────────────

const FILE = 'file'
let file = []
let lotEnCours = [] // opérations en train d'être rejouées
let envoi = null

const sauverFile = () => ecrireCle(FILE, [...lotEnCours, ...file])

/**
 * Envoie des opérations. Écritures déjà en attente : elles passent derrière, l'ordre
 * est gardé. Échec réseau : l'opération et les suivantes partent dans la file, sans
 * erreur. Refus du serveur : l'erreur remonte. Renvoie vrai si tout est parti.
 */
const envoyer = async (ops) => {
  if (!ops.length) return true
  if (file.length || envoi) {
    file = [...file, ...ops]
    sauverFile()
    return false
  }
  for (let i = 0; i < ops.length; i += 1) {
    try {
      await db.executer(ops[i])
    } catch (err) {
      if (!estErreurReseau(err)) throw err
      file = [...file, ...ops.slice(i)]
      sauverFile()
      return false
    }
  }
  return true
}

/** Rejoue la file ; une fois vide, relit tout pour rattraper le serveur. */
export const vider = () => {
  if (envoi) return envoi
  if (!file.length) return Promise.resolve()
  lotEnCours = file
  file = []
  envoi = rejouer(lotEnCours, db.executer, estErreurReseau)
    .then(({ restantes }) => {
      // Ce qui reste passe devant ce qui a été ajouté pendant le rejeu.
      file = [...restantes, ...file]
    })
    .finally(() => {
      lotEnCours = []
      envoi = null
      sauverFile()
      if (!file.length) relire().catch((err) => console.error('[repas] relecture', err))
    })
  return envoi
}

// ── Lecture ───────────────────────────────────────────────────────────────────

const lireTout = async () => {
  const [plats, lots, cuisinees, aCuisiner, creneaux, rayons, articles, connus] = await Promise.all([
    db.getPlats(), db.getLots(), db.getPartsCuisinees(), db.getACuisiner(),
    db.getCreneaux(ajouterJours(aujourdhui(), -JOURS_PASSES)), db.getRayons(), db.getArticles(), db.getConnus(),
  ])
  return { plats, lots, dernieres: dernieresFois(cuisinees, aujourdhui()), aCuisiner, creneaux, rayons, articles, connus }
}

/** Relit tout le foyer, sauf si des écritures attendent encore (l'écran les montre déjà). */
export const relire = async () => {
  if (!etat.foyerId || file.length || envoi) return
  const donnees = await lireTout()
  if (file.length || envoi) return
  publier({ ...etat, ...donnees, charge: true })
}

/**
 * Ouvre le foyer : reprend la file gardée, tente de la vider, puis lit tout. Si des
 * écritures attendent encore, l'écran repart de la dernière copie (qui les montre).
 */
export const ouvrir = async ({ userId, acces, foyer }) => {
  contexte = { userId, acces, foyer }
  file = (await lireLocal(FILE)) ?? []
  if (file.length) await vider()
  if (file.length) {
    const copie = await lireCopie(userId)
    if (copie) {
      publier({ ...VIDE, foyerId: foyer.id, ...copie.donnees, charge: true })
      return
    }
  }
  publier({ ...VIDE, foyerId: foyer.id, ...(await lireTout()), charge: true })
}

/** Ouvre le foyer depuis la dernière copie, sans réseau. */
export const ouvrirHorsLigne = async (copie) => {
  contexte = { userId: copie.userId, acces: copie.acces, foyer: copie.foyer }
  file = (await lireLocal(FILE)) ?? []
  publier({ ...VIDE, foyerId: copie.foyer.id, ...copie.donnees, charge: true })
}

// ── Temps réel ────────────────────────────────────────────────────────────────

const TABLES = ['meal_dishes', 'meal_to_cook', 'meal_slots', 'meal_slot_portions', 'meal_freezer', 'shopping_items']
const SURBRILLANCE_MS = 1400
const PROPRE_MS = 4000

// Lignes écrites ici ces dernières secondes, et tables touchées par une fonction du
// serveur (ids créés là-bas) : leurs échos ne s'allument pas.
const propres = new Map()
let rpcJusqua = 0

const noterPropres = (ops) => {
  const fin = Date.now() + PROPRE_MS
  for (const op of ops) {
    if (op.rpc) rpcJusqua = fin
    if (op.valeurs?.id) propres.set(op.valeurs.id, fin)
    for (const id of op.ids ?? []) propres.set(id, fin)
  }
}

const estPropre = (table, id) => {
  const maintenant = Date.now()
  if ((propres.get(id) ?? 0) > maintenant) return true
  return rpcJusqua > maintenant && table !== 'meal_dishes' && table !== 'shopping_items'
}

/** Clé allumée par un changement : l'élément de l'écran qui le montre. */
const cleSurbrillance = (table, ligne) => {
  if (table === 'shopping_items') return `article:${ligne.id}`
  if (table === 'meal_slots') return `creneau:${ligne.id}`
  if (table === 'meal_slot_portions') return ligne.slot_id ? `creneau:${ligne.slot_id}` : null
  if (table === 'meal_to_cook') return `aCuisiner:${ligne.id}`
  if (table === 'meal_dishes') return `plat:${ligne.id}`
  if (table === 'meal_freezer') return ligne.dish_id ? `plat:${ligne.dish_id}` : null
  return null
}

let minuterieRelecture = null
const allumees = new Set()

const allumer = (cles) => {
  const nouvelles = cles.filter(Boolean)
  if (!nouvelles.length) return
  nouvelles.forEach((c) => allumees.add(c))
  publier({ ...etat, surbrillance: Object.fromEntries([...allumees].map((c) => [c, true])) })
  setTimeout(() => {
    nouvelles.forEach((c) => allumees.delete(c))
    publier({ ...etat, surbrillance: Object.fromEntries([...allumees].map((c) => [c, true])) })
  }, SURBRILLANCE_MS)
}

let enAttente = []
const recevoir = (table, { eventType, new: nouvelle, old }) => {
  const ligne = eventType === 'DELETE' ? old : nouvelle
  if (eventType !== 'DELETE' && ligne?.id && !estPropre(table, ligne.id)) enAttente.push(cleSurbrillance(table, ligne))
  clearTimeout(minuterieRelecture)
  // Plusieurs changements d'un coup (une fonction du serveur) : une seule relecture.
  minuterieRelecture = setTimeout(() => {
    const cles = enAttente
    enAttente = []
    relire().then(() => allumer(cles), (err) => console.error('[repas] relecture', err))
  }, 300)
}

/**
 * Suit le foyer tant que l'app est ouverte : changements de l'autre membre (Realtime),
 * file rejouée au retour du réseau, au retour au premier plan et toutes les 20 s
 * tant qu'elle n'est pas vide, relecture au retour au premier plan.
 * Renvoie la fonction qui arrête tout.
 */
export const suivre = (foyerId) => {
  const canal = supabase.channel(`repas-${foyerId}`)
  for (const table of TABLES) {
    canal.on('postgres_changes', { event: '*', schema: 'public', table, filter: `household_id=eq.${foyerId}` },
      (payload) => recevoir(table, payload))
  }
  canal.subscribe()

  const rattraper = () => {
    if (file.length) vider()
    else relire().catch((err) => console.error('[repas] relecture', err))
  }
  const auRetour = () => { if (document.visibilityState === 'visible') rattraper() }
  const minuterie = setInterval(() => { if (file.length) vider() }, 20000)
  window.addEventListener('online', rattraper)
  document.addEventListener('visibilitychange', auRetour)
  return () => {
    supabase.removeChannel(canal)
    clearInterval(minuterie)
    window.removeEventListener('online', rattraper)
    document.removeEventListener('visibilitychange', auRetour)
  }
}

// ── Écritures ─────────────────────────────────────────────────────────────────

/**
 * Applique `local` à l'état et envoie `ops`. Un refus du serveur remet l'état
 * d'avant, relit, et l'erreur remonte. Renvoie vrai si tout est parti tout de suite.
 */
const optimiste = async (local, ops) => {
  const avant = etat
  publier({ ...etat, ...local(etat) })
  noterPropres(ops)
  try {
    return await envoyer(ops)
  } catch (err) {
    publier({ ...etat, ...Object.fromEntries(DONNEES.map((k) => [k, avant[k]])) })
    relire().catch(() => {})
    throw err
  }
}

/** Relit après une écriture dont le serveur crée des ids, une fois tout parti. */
const relireApres = (parti) => { if (parti) relire().catch(() => {}) }

const nouvelId = () => crypto.randomUUID()

export const creerPlat = ({ name, jowUrl, jowRecipeId, usualPortions }) => {
  const plat = {
    id: nouvelId(), household_id: etat.foyerId, name: name.trim(),
    jow_url: jowUrl || null, jow_recipe_id: jowRecipeId || null,
    usual_portions: usualPortions, archived: false,
  }
  return optimiste((e) => ({ plats: [...e.plats, plat] }), [db.insererPlat(plat)])
}

export const modifierPlat = (id, champs) => optimiste(
  (e) => ({ plats: e.plats.map((p) => (p.id === id ? { ...p, ...champs } : p)) }),
  [db.modifierPlat(id, champs)],
)

export const supprimerPlat = (id) => optimiste(
  (e) => ({ plats: e.plats.filter((p) => p.id !== id), lots: e.lots.filter((l) => l.dish_id !== id) }),
  [db.supprimerPlat(id)],
)


export const ajouterAuCongelateur = (dishId, portions) => {
  const lot = { id: nouvelId(), household_id: etat.foyerId, dish_id: dishId, portions, frozen_on: aujourdhui() }
  return optimiste(
    (e) => ({ lots: [...e.lots, { ...lot, created_at: new Date().toISOString() }] }),
    [db.insererLot(lot)],
  )
}

/** Porte le stock d'un plat à `cible` parts (correction depuis la fiche). */
export const corrigerCongelateur = (dishId, cible) => {
  const lotsDuPlat = etat.lots.filter((l) => l.dish_id === dishId)
  const { ajout, modifs, suppressions } = corrigerLots(lotsDuPlat, cible)
  if (!ajout && !modifs.length && !suppressions.length) return Promise.resolve()
  if (ajout) return ajouterAuCongelateur(dishId, ajout.portions)
  return optimiste(
    (e) => ({
      lots: e.lots
        .filter((l) => !suppressions.includes(l.id))
        .map((l) => ({ ...l, portions: modifs.find((m) => m.id === l.id)?.portions ?? l.portions })),
    }),
    [...(suppressions.length ? [db.supprimerLots(suppressions)] : []), ...modifs.map((m) => db.modifierLot(m.id, m.portions))],
  )
}

// ── Menus ─────────────────────────────────────────────────────────────────────

/** Ajoute des parts à cuisiner : sur la ligne du plat s'il en a une, sinon une nouvelle. */
const versACuisiner = (dishId, portions) => {
  const ligne = etat.aCuisiner.find((l) => l.dish_id === dishId)
  if (ligne) {
    const total = ligne.portions + portions
    return {
      local: (e) => ({ aCuisiner: e.aCuisiner.map((l) => (l.id === ligne.id ? { ...l, portions: total } : l)) }),
      ops: [db.modifierACuisiner(ligne.id, total)],
    }
  }
  const nouvelle = { id: nouvelId(), household_id: etat.foyerId, dish_id: dishId, portions }
  return {
    local: (e) => ({ aCuisiner: [...e.aCuisiner, { ...nouvelle, position: Date.now() / 1000 }] }),
    ops: [db.insererACuisiner(nouvelle)],
  }
}

/** Remet des parts au congélateur, en un lot du jour. */
const versCongelateur = (dishId, portions) => {
  const lot = { id: nouvelId(), household_id: etat.foyerId, dish_id: dishId, portions, frozen_on: aujourdhui() }
  return {
    local: (e) => ({ lots: [...e.lots, { ...lot, created_at: new Date().toISOString() }] }),
    ops: [db.insererLot(lot)],
  }
}

/** Plusieurs changements locaux à la suite. */
const enchainer = (...locaux) => (e) => locaux.reduce((acc, f) => ({ ...acc, ...f({ ...e, ...acc }) }), {})

export const ajouterACuisiner = (dishId, portions) => {
  const op = versACuisiner(dishId, portions)
  return optimiste(op.local, op.ops)
}

export const retirerACuisiner = (id) => optimiste(
  (e) => ({ aCuisiner: e.aCuisiner.filter((l) => l.id !== id) }),
  [db.supprimerACuisiner(id)],
)

/** Ajoute des parts à des repas, localement (créneaux créés au besoin). */
const ajouterAuxRepas = (dishId, placements, source) => (e) => {
  let creneaux = e.creneaux
  for (const p of placements) {
    const c = cle(p.day, p.moment)
    const existant = creneaux.find((x) => cle(x.day, x.moment) === c)
    const base = existant ?? { id: nouvelId(), day: p.day, moment: p.moment, places: 2, eaten_out: false, parts: [] }
    const deja = base.parts.find((x) => x.dish_id === dishId && x.source === source)
    const parts = deja
      ? base.parts.map((x) => (x === deja ? { ...x, portions: x.portions + p.portions } : x))
      : [...base.parts, { id: nouvelId(), dish_id: dishId, portions: p.portions, source }]
    const suivant = { ...base, eaten_out: false, parts }
    creneaux = existant ? creneaux.map((x) => (x === existant ? suivant : x)) : [...creneaux, suivant]
  }
  return { creneaux }
}

/**
 * Place les parts d'un plat dans les repas.
 * - from : `to_cook` (ligne `toCookId`), `freezer` ou `direct` (plat cuisiné pour l'occasion).
 * - congeler : parts cuisinées mises au congélateur (direct seulement).
 * - resteACuisiner : parts cuisinées pas placées, gardées à cuisiner (direct seulement).
 */
export const placer = async ({ dishId, placements, from, toCookId = null, congeler = 0, resteACuisiner = 0 }) => {
  const total = placements.reduce((s, p) => s + p.portions, 0)
  const locaux = []
  if (total > 0) locaux.push(ajouterAuxRepas(dishId, placements, from === 'freezer' ? 'freezer' : 'cooked'))
  if (from === 'to_cook' && total > 0) {
    locaux.push((e) => ({
      aCuisiner: e.aCuisiner
        .map((l) => (l.id === toCookId ? { ...l, portions: l.portions - total } : l))
        .filter((l) => l.portions > 0),
    }))
  }
  if (from === 'freezer' && total > 0) locaux.push((e) => ({ lots: sortirDesLots(e.lots, dishId, total) }))
  const gel = congeler > 0 ? versCongelateur(dishId, congeler) : null
  if (gel) locaux.push(gel.local)
  const reste = resteACuisiner > 0 ? versACuisiner(dishId, resteACuisiner) : null
  if (reste) locaux.push(reste.local)

  const parti = await optimiste(enchainer(...locaux), [
    ...(total > 0 ? [db.placerParts({ dishId, placements, from, toCookId })] : []),
    ...(gel ? gel.ops : []),
    ...(reste ? reste.ops : []),
  ])
  relireApres(parti)
}

/** Retire une part d'un repas ; `vers` : `to_cook`, `freezer` ou null (jetée). */
export const retirerPart = (creneauId, part, vers) => {
  const retour = vers === 'to_cook' ? versACuisiner(part.dish_id, part.portions)
    : vers === 'freezer' ? versCongelateur(part.dish_id, part.portions) : null
  return optimiste(
    enchainer(
      (e) => ({ creneaux: e.creneaux.map((c) => (c.id === creneauId ? { ...c, parts: c.parts.filter((p) => p.id !== part.id) } : c)) }),
      ...(retour ? [retour.local] : []),
    ),
    [db.supprimerParts([part.id]), ...(retour ? retour.ops : [])],
  )
}

/** Remplace un plat d'un repas par un autre, avec le même nombre de parts au plus. */
export const remplacer = async (creneau, ancienne, { dishId, from, toCookId = null, portions }) => {
  await retirerPart(creneau.id, ancienne, ancienne.source === 'freezer' ? 'freezer' : 'to_cook')
  await placer({ dishId, from, toCookId, placements: [{ day: creneau.day, moment: creneau.moment, portions }] })
}

/** Change un champ d'un repas, en le créant s'il n'existe pas encore. */
const champsRepas = (c, champs) => {
  const existant = etat.creneaux.find((x) => cle(x.day, x.moment) === c)
  if (existant) {
    return {
      id: existant.id,
      local: (e) => ({ creneaux: e.creneaux.map((x) => (x.id === existant.id ? { ...x, ...champs } : x)) }),
      ops: [db.modifierCreneau(existant.id, champs)],
    }
  }
  const nouveau = { id: nouvelId(), household_id: etat.foyerId, ...lireCle(c), places: 2, eaten_out: false, ...champs }
  return {
    id: nouveau.id,
    local: (e) => ({ creneaux: [...e.creneaux, { ...nouveau, parts: [] }] }),
    ops: [db.insererCreneau(nouveau)],
  }
}

export const changerPlaces = (c, places) => {
  const op = champsRepas(c, { places })
  return optimiste(op.local, op.ops)
}

/** Repas pris dehors : ses parts repartent (cuisinées à cuisiner, congelées au congélateur). */
export const mettreDehors = (c) => {
  const creneau = indexer(etat.creneaux)[c]
  const parts = creneau?.parts ?? []
  // Un plat n'a qu'une ligne cuisinée par repas : les retours ne se chevauchent pas.
  const retours = parts.map((p) => (p.source === 'freezer' ? versCongelateur : versACuisiner)(p.dish_id, p.portions))
  const op = champsRepas(c, { eaten_out: true })
  return optimiste(
    enchainer(
      op.local,
      (e) => ({ creneaux: e.creneaux.map((x) => (x.id === op.id ? { ...x, parts: [] } : x)) }),
      ...retours.map((r) => r.local),
    ),
    [
      ...(parts.length ? [db.supprimerParts(parts.map((p) => p.id))] : []),
      ...op.ops,
      ...retours.flatMap((r) => r.ops),
    ],
  ).then(relireApres)
}

export const annulerDehors = (c) => {
  const op = champsRepas(c, { eaten_out: false })
  return optimiste(op.local, op.ops)
}

/** Déplace un repas sur un autre : vers un repas vide, ou en échangeant les deux. */
export const deplacerRepas = (de, vers) => {
  const index = indexer(etat.creneaux)
  const a = index[de]
  if (!a || de === vers) return Promise.resolve()
  const b = index[vers]
  const opB = b ? null : champsRepas(vers, {})
  const idB = b?.id ?? opB.id
  const plan = planEchange(a.parts, b?.parts ?? [])
  const dehorsA = Boolean(a.eaten_out)
  const dehorsB = Boolean(b?.eaten_out)
  return optimiste(
    enchainer(
      ...(opB ? [opB.local] : []),
      (e) => ({
        creneaux: e.creneaux.map((x) => {
          if (x.id === a.id) return { ...x, parts: (b?.parts ?? []).map((p) => ({ ...p })), eaten_out: dehorsB }
          if (x.id === idB) return { ...x, parts: a.parts.map((p) => ({ ...p })), eaten_out: dehorsA }
          return x
        }),
      }),
    ),
    [
      ...(opB ? opB.ops : []),
      ...(plan.versB.length ? [db.deplacerParts(plan.versB, idB)] : []),
      ...(plan.versA.length ? [db.deplacerParts(plan.versA, a.id)] : []),
      ...plan.communs.flatMap((c) => [db.modifierPart(c.idA, c.partsB), db.modifierPart(c.idB, c.partsA)]),
      ...(dehorsA !== dehorsB
        ? [db.modifierCreneau(a.id, { eaten_out: dehorsB }), db.modifierCreneau(idB, { eaten_out: dehorsA })]
        : []),
    ],
  ).then(relireApres)
}

// ── Courses ───────────────────────────────────────────────────────────────────

/** Ajoute un article à la liste et retient son rayon pour la prochaine fois. */
export const ajouterArticle = ({ nom, quantite, unite, rayonId }) => {
  const article = {
    id: nouvelId(), household_id: etat.foyerId, name: nom, quantity: quantite,
    unit: quantite == null ? null : unite, aisle_id: rayonId,
  }
  const connu = { household_id: etat.foyerId, name_key: normaliser(nom), name: nom, aisle_id: rayonId, used_at: new Date().toISOString() }
  return optimiste(
    (e) => ({
      articles: [...e.articles, { ...article, checked: false, checked_at: null, created_at: new Date().toISOString() }],
      connus: [...e.connus.filter((c) => c.name_key !== connu.name_key), connu],
    }),
    [db.insererArticle(article), db.retenirArticle(connu)],
  )
}

/** Modifie le nom, la quantité ou le rayon d'un article, et retient son rayon. */
export const modifierArticle = (id, { nom, quantite, unite, rayonId }) => {
  const valeurs = { name: nom, quantity: quantite, unit: quantite == null ? null : unite, aisle_id: rayonId }
  const connu = { household_id: etat.foyerId, name_key: normaliser(nom), name: nom, aisle_id: rayonId, used_at: new Date().toISOString() }
  return optimiste(
    (e) => ({
      articles: e.articles.map((a) => (a.id === id ? { ...a, ...valeurs } : a)),
      connus: [...e.connus.filter((c) => c.name_key !== connu.name_key), connu],
    }),
    [db.modifierArticle(id, valeurs), db.retenirArticle(connu)],
  )
}

export const supprimerArticle = (id) => optimiste(
  (e) => ({ articles: e.articles.filter((a) => a.id !== id) }),
  [db.supprimerArticles([id])],
)

export const cocherArticle = (id, checked) => optimiste(
  (e) => ({ articles: e.articles.map((a) => (a.id === id ? { ...a, checked } : a)) }),
  [db.cocherArticle(id, checked)],
)

/** Retire de la liste tous les articles cochés. */
export const viderCoches = () => {
  const ids = etat.articles.filter((a) => a.checked).map((a) => a.id)
  if (!ids.length) return Promise.resolve()
  return optimiste((e) => ({ articles: e.articles.filter((a) => !ids.includes(a.id)) }), [db.supprimerArticles(ids)])
}
