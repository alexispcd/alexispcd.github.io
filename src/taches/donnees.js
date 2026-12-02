import supabase from '../lib/supabase'
import { callFunction } from '../lib/functions'

// Données de Tâches : lecture directe (RLS, lecture seule), toute écriture par
// l'Edge Function `taches`, qui replanifie.

const appeler = (action, champs = {}) => callFunction('taches', { action, ...champs })

/** Tâches à faire, et faites prévues à partir d'aujourd'hui. */
export const getTaches = async (aujourdhui) => {
  const { data, error } = await supabase
    .from('task_items')
    .select('*')
    .or(`status.eq.todo,scheduled_date.gte.${aujourdhui}`)
  if (error) throw error
  return data ?? []
}

export const getTache = async (id) => {
  const { data, error } = await supabase.from('task_items').select('*').eq('id', id).maybeSingle()
  if (error) throw error
  return data
}

export const getReglages = async () => {
  const [reglages, recurrences] = await Promise.all([
    supabase.from('task_settings').select('weekday_capacity, weekend_capacity').maybeSingle(),
    supabase.from('task_recurrences').select('*').eq('active', true).order('created_at'),
  ])
  if (reglages.error) throw reglages.error
  if (recurrences.error) throw recurrences.error
  return {
    semaine: reglages.data?.weekday_capacity ?? 3,
    weekend: reglages.data?.weekend_capacity ?? 5,
    recurrences: recurrences.data ?? [],
  }
}

export const ajouterTache = (champs) => appeler('ajouter', champs)
export const modifierTache = (id, champs) => appeler('modifier', { id, ...champs })
export const deplacerTache = (id, jour) => appeler('deplacer', { id, jour })
export const terminerTache = (id) => appeler('terminer', { id })
export const rouvrirTache = (id) => appeler('rouvrir', { id })
export const supprimerTache = (id) => appeler('supprimer', { id })
export const cocherEtape = (id, index, fait) => appeler('etape', { id, index, fait })
export const expliquerTache = (id) => appeler('expliquer', { id })
export const creerRecurrence = (champs) => appeler('recurrence_creer', champs)
export const supprimerRecurrence = (id) => appeler('recurrence_supprimer', { id })
export const nouveauJeton = () => appeler('jeton')
export const enregistrerCapacites = (semaine, weekend) =>
  appeler('reglages', { weekday_capacity: semaine, weekend_capacity: weekend })
export const cleNotifications = () => appeler('cle_notifications')
export const abonnerNotifications = (abonnement) => appeler('abonner', abonnement)
export const desabonnerNotifications = (endpoint) => appeler('desabonner', { endpoint })
export const testerNotification = () => appeler('tester_notification')
