import { useSyncExternalStore } from 'react'
import { jourLocal } from '../lib/dates'
import * as db from './donnees'
import { corrigerLots, dernieresFois } from './plats'

// Données du foyer gardées en mémoire et partagées par les onglets. Chaque écriture
// est appliquée tout de suite à l'écran, puis envoyée ; en cas d'échec, l'état d'avant
// revient et l'erreur remonte à l'appelant (qui affiche le Message).

let etat = { foyerId: null, plats: [], lots: [], dernieres: {}, charge: false }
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

/** Lit tout le foyer (à l'ouverture et au retour au premier plan). */
export const charger = async (foyerId) => {
  const [plats, lots, cuisinees] = await Promise.all([db.getPlats(), db.getLots(), db.getPartsCuisinees()])
  publier({ ...etat, foyerId, plats, lots, dernieres: dernieresFois(cuisinees, aujourdhui()), charge: true })
}

export const relire = () => (etat.foyerId ? charger(etat.foyerId) : Promise.resolve())

/** Applique `local` à l'état, lance `distant`, revient en arrière s'il échoue. */
const optimiste = async (local, distant) => {
  const avant = etat
  publier({ ...etat, ...local(etat) })
  try {
    await distant()
  } catch (err) {
    publier({ ...etat, plats: avant.plats, lots: avant.lots })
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

export const ajouterACuisiner = (dishId, portions) => db.insererACuisiner({
  id: nouvelId(), household_id: etat.foyerId, dish_id: dishId, portions,
})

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
