import supabase from '../lib/supabase'

// Accès aux tables de Repas, sous RLS (voir CLAUDE.md, Repas). Les lectures
// s'exécutent tout de suite ; chaque écriture est d'abord décrite par une opération
// (objet simple, gardé tel quel dans la file hors ligne), puis passée à `executer`.

const verifier = ({ data, error }) => {
  if (error) throw error
  return data
}

/** Foyer du compte connecté ({ id, name }), ou null s'il n'est rattaché à aucun foyer. */
export const getFoyer = async () => {
  const data = verifier(await supabase
    .from('meal_household_members')
    .select('household:meal_households(id, name)')
    .maybeSingle())
  return data?.household ?? null
}

export const getPlats = async () => verifier(await supabase
  .from('meal_dishes')
  .select('id, name, jow_url, jow_recipe_id, usual_portions, archived')
  .order('name'))

export const getLots = async () => verifier(await supabase
  .from('meal_freezer')
  .select('id, dish_id, portions, frozen_on, created_at'))

/** Parts cuisinées et leur jour, pour la dernière fois qu'un plat a été mangé. */
export const getPartsCuisinees = async () => {
  const data = verifier(await supabase
    .from('meal_slot_portions')
    .select('dish_id, slot:meal_slots!inner(day)')
    .eq('source', 'cooked'))
  return data.map((p) => ({ dish_id: p.dish_id, day: p.slot.day }))
}

export const insererPlat = (plat) => ({ table: 'meal_dishes', action: 'insert', valeurs: plat })

export const modifierPlat = (id, champs) => ({ table: 'meal_dishes', action: 'update', valeurs: champs, ids: [id] })

export const supprimerPlat = (id) => ({ table: 'meal_dishes', action: 'delete', ids: [id] })

export const insererACuisiner = (ligne) => ({ table: 'meal_to_cook', action: 'insert', valeurs: ligne })

export const insererLot = (lot) => ({ table: 'meal_freezer', action: 'insert', valeurs: lot })

export const modifierLot = (id, portions) => ({ table: 'meal_freezer', action: 'update', valeurs: { portions }, ids: [id] })

export const supprimerLots = (ids) => ({ table: 'meal_freezer', action: 'delete', ids })

// ── Menus ─────────────────────────────────────────────────────────────────────

export const getACuisiner = async () => verifier(await supabase
  .from('meal_to_cook')
  .select('id, dish_id, portions, position')
  .order('position'))

/** Repas à partir de `depuis` (jour), avec leurs parts. */
export const getCreneaux = async (depuis) => verifier(await supabase
  .from('meal_slots')
  .select('id, day, moment, places, eaten_out, parts:meal_slot_portions(id, dish_id, portions, source)')
  .gte('day', depuis))

export const placerParts = ({ dishId, placements, from, toCookId = null }) => ({
  rpc: 'meal_place_portions',
  args: { p_dish_id: dishId, p_placements: placements, p_from: from, p_to_cook_id: toCookId },
})

export const insererCreneau = (creneau) => ({ table: 'meal_slots', action: 'insert', valeurs: creneau })

export const modifierCreneau = (id, champs) => ({ table: 'meal_slots', action: 'update', valeurs: champs, ids: [id] })

export const supprimerParts = (ids) => ({ table: 'meal_slot_portions', action: 'delete', ids })

export const deplacerParts = (ids, slotId) => ({ table: 'meal_slot_portions', action: 'update', valeurs: { slot_id: slotId }, ids })

export const modifierPart = (id, portions) => ({ table: 'meal_slot_portions', action: 'update', valeurs: { portions }, ids: [id] })

export const modifierACuisiner = (id, portions) => ({ table: 'meal_to_cook', action: 'update', valeurs: { portions }, ids: [id] })

export const supprimerACuisiner = (id) => ({ table: 'meal_to_cook', action: 'delete', ids: [id] })

// ── Courses ───────────────────────────────────────────────────────────────────

export const getRayons = async () => verifier(await supabase
  .from('shopping_aisles').select('id, name, position').order('position'))

export const getArticles = async () => verifier(await supabase
  .from('shopping_items')
  .select('id, name, quantity, unit, aisle_id, checked, checked_at, created_at'))

export const getConnus = async () => verifier(await supabase
  .from('shopping_known_items').select('name_key, name, aisle_id, used_at'))

export const insererArticle = (article) => ({ table: 'shopping_items', action: 'insert', valeurs: article })

export const cocherArticle = (id, checked) => ({
  table: 'shopping_items', action: 'update',
  valeurs: { checked, checked_at: checked ? new Date().toISOString() : null }, ids: [id],
})

export const modifierArticle = (id, valeurs) => ({ table: 'shopping_items', action: 'update', valeurs, ids: [id] })

export const supprimerArticles = (ids) => ({ table: 'shopping_items', action: 'delete', ids })

export const retenirArticle = (connu) => ({
  table: 'shopping_known_items', action: 'upsert', valeurs: connu, onConflict: 'household_id,name_key',
})
/**
 * Exécute une opération d'écriture : `{ table, action, valeurs?, ids?, onConflict? }`
 * (insert, update, delete, upsert ; `ids` filtre par id) ou `{ rpc, args }`.
 */
export const executer = async (op) => {
  if (op.rpc) return verifier(await supabase.rpc(op.rpc, op.args))
  const table = supabase.from(op.table)
  if (op.action === 'insert') return verifier(await table.insert(op.valeurs))
  if (op.action === 'upsert') return verifier(await table.upsert(op.valeurs, { onConflict: op.onConflict }))
  if (op.action === 'update') return verifier(await table.update(op.valeurs).in('id', op.ids))
  if (op.action === 'delete') return verifier(await table.delete().in('id', op.ids))
  throw new Error(`[repas] opération inconnue ${op.action}`)
}
