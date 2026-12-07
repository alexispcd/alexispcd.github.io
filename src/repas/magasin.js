import { useSyncExternalStore } from 'react'
import { jourLocal } from '../lib/dates'
import * as db from './donnees'
import { corrigerLots, dernieresFois, normaliser } from './plats'
import { JOURS_PASSES, ajouterJours, cle, indexer, lireCle, planEchange, sortirDesLots } from './menus'

// Données du foyer gardées en mémoire et partagées par les onglets. Chaque écriture
// est appliquée tout de suite à l'écran, puis envoyée ; en cas d'échec, l'état d'avant
// revient et l'erreur remonte à l'appelant (qui affiche le Message).

let etat = { foyerId: null, plats: [], lots: [], dernieres: {}, aCuisiner: [], creneaux: [], rayons: [], articles: [], connus: [], charge: false }
const abonnes = new Set()

const publier = (suivant) => {
  etat = suivant
  abonnes.forEach((f) => f())
}

const abonner = (f) => {
  abonnes.add(f)
  return () => abonnes.delete(f)
}

export const useMagasin = () => useSyncExternalStore(abonner, () => etat)

export const aujourdhui = () => jourLocal(new Date())

/** Heure locale du moment (0 à 23), pour le repas en cours. */
export const heure = () => new Date().getHours()

/** Lit tout le foyer (à l'ouverture et au retour au premier plan). */
export const charger = async (foyerId) => {
  const [plats, lots, cuisinees, aCuisiner, creneaux, rayons, articles, connus] = await Promise.all([
    db.getPlats(), db.getLots(), db.getPartsCuisinees(), db.getACuisiner(),
    db.getCreneaux(ajouterJours(aujourdhui(), -JOURS_PASSES)), db.getRayons(), db.getArticles(), db.getConnus(),
  ])
  publier({
    ...etat, foyerId, plats, lots, dernieres: dernieresFois(cuisinees, aujourdhui()), aCuisiner, creneaux,
    rayons, articles, connus, charge: true,
  })
}

export const relire = () => (etat.foyerId ? charger(etat.foyerId) : Promise.resolve())

/** Applique `local` à l'état, lance `distant`, revient en arrière s'il échoue. */
const optimiste = async (local, distant) => {
  const avant = etat
  publier({ ...etat, ...local(etat) })
  try {
    await distant()
  } catch (err) {
    publier({
      ...etat, plats: avant.plats, lots: avant.lots, aCuisiner: avant.aCuisiner, creneaux: avant.creneaux,
      articles: avant.articles, connus: avant.connus,
    })
    throw err
  }
}

const nouvelId = () => crypto.randomUUID()

export const creerPlat = ({ name, jowUrl, jowRecipeId, usualPortions }) => {
  const plat = {
    id: nouvelId(), household_id: etat.foyerId, name: name.trim(),
    jow_url: jowUrl || null, jow_recipe_id: jowRecipeId || null,
    usual_portions: usualPortions, archived: false,
  }
  return optimiste((e) => ({ plats: [...e.plats, plat] }), () => db.insererPlat(plat))
}

export const modifierPlat = (id, champs) => optimiste(
  (e) => ({ plats: e.plats.map((p) => (p.id === id ? { ...p, ...champs } : p)) }),
  () => db.modifierPlat(id, champs),
)

export const supprimerPlat = (id) => optimiste(
  (e) => ({ plats: e.plats.filter((p) => p.id !== id), lots: e.lots.filter((l) => l.dish_id !== id) }),
  () => db.supprimerPlat(id),
)


export const ajouterAuCongelateur = (dishId, portions) => {
  const lot = { id: nouvelId(), household_id: etat.foyerId, dish_id: dishId, portions, frozen_on: aujourdhui() }
  return optimiste(
    (e) => ({ lots: [...e.lots, { ...lot, created_at: new Date().toISOString() }] }),
    () => db.insererLot(lot),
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
    async () => {
      if (suppressions.length) await db.supprimerLots(suppressions)
      for (const m of modifs) await db.modifierLot(m.id, m.portions)
    },
  )
}

// ── Menus ─────────────────────────────────────────────────────────────────────

/** Relit à cuisiner, repas et congélateur (ids créés par le serveur). */
const relireMenus = async () => {
  const [aCuisiner, creneaux, lots] = await Promise.all([
    db.getACuisiner(), db.getCreneaux(ajouterJours(aujourdhui(), -JOURS_PASSES)), db.getLots(),
  ])
  publier({ ...etat, aCuisiner, creneaux, lots })
}

/** Ajoute des parts à cuisiner : sur la ligne du plat s'il en a une, sinon une nouvelle. */
const versACuisiner = (dishId, portions) => {
  const ligne = etat.aCuisiner.find((l) => l.dish_id === dishId)
  if (ligne) {
    const total = ligne.portions + portions
    return {
      local: (e) => ({ aCuisiner: e.aCuisiner.map((l) => (l.id === ligne.id ? { ...l, portions: total } : l)) }),
      distant: () => db.modifierACuisiner(ligne.id, total),
    }
  }
  const nouvelle = { id: nouvelId(), household_id: etat.foyerId, dish_id: dishId, portions }
  return {
    local: (e) => ({ aCuisiner: [...e.aCuisiner, { ...nouvelle, position: Date.now() / 1000 }] }),
    distant: () => db.insererACuisiner(nouvelle),
  }
}

/** Remet des parts au congélateur, en un lot du jour. */
const versCongelateur = (dishId, portions) => {
  const lot = { id: nouvelId(), household_id: etat.foyerId, dish_id: dishId, portions, frozen_on: aujourdhui() }
  return {
    local: (e) => ({ lots: [...e.lots, { ...lot, created_at: new Date().toISOString() }] }),
    distant: () => db.insererLot(lot),
  }
}

/** Plusieurs changements locaux à la suite. */
const enchainer = (...locaux) => (e) => locaux.reduce((acc, f) => ({ ...acc, ...f({ ...e, ...acc }) }), {})

export const ajouterACuisiner = (dishId, portions) => {
  const op = versACuisiner(dishId, portions)
  return optimiste(op.local, op.distant)
}

export const retirerACuisiner = (id) => optimiste(
  (e) => ({ aCuisiner: e.aCuisiner.filter((l) => l.id !== id) }),
  () => db.supprimerACuisiner(id),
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

  await optimiste(enchainer(...locaux), async () => {
    if (total > 0) await db.placerParts({ dishId, placements, from, toCookId })
    if (gel) await gel.distant()
    if (reste) await reste.distant()
  })
  relireMenus().catch(() => {})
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
    async () => {
      await db.supprimerParts([part.id])
      if (retour) await retour.distant()
    },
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
      distant: () => db.modifierCreneau(existant.id, champs),
    }
  }
  const nouveau = { id: nouvelId(), household_id: etat.foyerId, ...lireCle(c), places: 2, eaten_out: false, ...champs }
  return {
    id: nouveau.id,
    local: (e) => ({ creneaux: [...e.creneaux, { ...nouveau, parts: [] }] }),
    distant: () => db.insererCreneau(nouveau),
  }
}

export const changerPlaces = (c, places) => {
  const op = champsRepas(c, { places })
  return optimiste(op.local, op.distant)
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
    async () => {
      if (parts.length) await db.supprimerParts(parts.map((p) => p.id))
      await op.distant()
      for (const r of retours) await r.distant()
    },
  ).then(() => relireMenus().catch(() => {}))
}

export const annulerDehors = (c) => {
  const op = champsRepas(c, { eaten_out: false })
  return optimiste(op.local, op.distant)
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
    async () => {
      if (opB) await opB.distant()
      if (plan.versB.length) await db.deplacerParts(plan.versB, idB)
      if (plan.versA.length) await db.deplacerParts(plan.versA, a.id)
      for (const c of plan.communs) {
        await db.modifierPart(c.idA, c.partsB)
        await db.modifierPart(c.idB, c.partsA)
      }
      if (dehorsA !== dehorsB) {
        await db.modifierCreneau(a.id, { eaten_out: dehorsB })
        await db.modifierCreneau(idB, { eaten_out: dehorsA })
      }
    },
  ).then(() => relireMenus().catch(() => {}))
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
    async () => {
      await db.insererArticle(article)
      await db.retenirArticle(connu)
    },
  )
}

export const cocherArticle = (id, checked) => optimiste(
  (e) => ({ articles: e.articles.map((a) => (a.id === id ? { ...a, checked } : a)) }),
  () => db.cocherArticle(id, checked),
)

/** Retire de la liste tous les articles cochés. */
export const viderCoches = () => {
  const ids = etat.articles.filter((a) => a.checked).map((a) => a.id)
  if (!ids.length) return Promise.resolve()
  return optimiste((e) => ({ articles: e.articles.filter((a) => !ids.includes(a.id)) }), () => db.supprimerArticles(ids))
}
