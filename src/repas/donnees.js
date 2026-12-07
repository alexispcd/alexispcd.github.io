import supabase from '../lib/supabase'

/** Foyer du compte connecté ({ id, name }), ou null s'il n'est rattaché à aucun foyer. */
export const getFoyer = async () => {
  const { data, error } = await supabase
    .from('meal_household_members')
    .select('household:meal_households(id, name)')
    .maybeSingle()
  if (error) throw error
  return data?.household ?? null
}
