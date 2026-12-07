import supabase from '../lib/supabase'

// Accès aux tables de Repas, écritures directes sous RLS (voir CLAUDE.md, Repas).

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

export const insererPlat = async (plat) => verifier(await supabase.from('meal_dishes').insert(plat))

export const modifierPlat = async (id, champs) => verifier(await supabase.from('meal_dishes').update(champs).eq('id', id))

export const supprimerPlat = async (id) => verifier(await supabase.from('meal_dishes').delete().eq('id', id))

export const insererACuisiner = async (ligne) => verifier(await supabase.from('meal_to_cook').insert(ligne))

export const insererLot = async (lot) => verifier(await supabase.from('meal_freezer').insert(lot))

export const modifierLot = async (id, portions) => verifier(await supabase.from('meal_freezer').update({ portions }).eq('id', id))

export const supprimerLots = async (ids) => verifier(await supabase.from('meal_freezer').delete().in('id', ids))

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

export const placerParts = async ({ dishId, placements, from, toCookId = null }) => verifier(await supabase
  .rpc('meal_place_portions', { p_dish_id: dishId, p_placements: placements, p_from: from, p_to_cook_id: toCookId }))

export const insererCreneau = async (creneau) => verifier(await supabase.from('meal_slots').insert(creneau))

export const modifierCreneau = async (id, champs) => verifier(await supabase.from('meal_slots').update(champs).eq('id', id))

export const supprimerParts = async (ids) => verifier(await supabase.from('meal_slot_portions').delete().in('id', ids))

export const deplacerParts = async (ids, slotId) => verifier(await supabase
  .from('meal_slot_portions').update({ slot_id: slotId }).in('id', ids))

export const modifierPart = async (id, portions) => verifier(await supabase
  .from('meal_slot_portions').update({ portions }).eq('id', id))

export const modifierACuisiner = async (id, portions) => verifier(await supabase
  .from('meal_to_cook').update({ portions }).eq('id', id))

export const supprimerACuisiner = async (id) => verifier(await supabase.from('meal_to_cook').delete().eq('id', id))

// ── Courses ───────────────────────────────────────────────────────────────────

export const getRayons = async () => verifier(await supabase
  .from('shopping_aisles').select('id, name, position').order('position'))

export const getArticles = async () => verifier(await supabase
  .from('shopping_items')
  .select('id, name, quantity, unit, aisle_id, checked, checked_at, created_at'))

export const getConnus = async () => verifier(await supabase
  .from('shopping_known_items').select('name_key, name, aisle_id, used_at'))

export const insererArticle = async (article) => verifier(await supabase.from('shopping_items').insert(article))

export const cocherArticle = async (id, checked) => verifier(await supabase
  .from('shopping_items')
  .update({ checked, checked_at: checked ? new Date().toISOString() : null })
  .eq('id', id))

export const supprimerArticles = async (ids) => verifier(await supabase.from('shopping_items').delete().in('id', ids))

export const retenirArticle = async (connu) => verifier(await supabase
  .from('shopping_known_items').upsert(connu, { onConflict: 'household_id,name_key' }))
