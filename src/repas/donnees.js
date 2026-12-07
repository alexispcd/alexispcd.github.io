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
