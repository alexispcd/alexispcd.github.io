// Feuille « Modifier la tâche » : saisie tirée d'une tâche, et champs changés envoyés
// à la fonction `taches`. Pur, testé par edition.test.js.

/** « 2026-12-03T09:00 » : instant ISO en heure locale, pour un champ datetime-local. */
export const versChampLocal = (iso) => {
  if (!iso) return ''
  const d = new Date(iso)
  const deux = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}T${deux(d.getHours())}:${deux(d.getMinutes())}`
}

/** Saisie de départ, tirée de la tâche. */
export const saisieDe = (t) => ({
  title: t.title ?? '',
  deadline: t.deadline ?? '',
  priority: t.priority ?? 'normale',
  points: t.points,
  notes: t.notes ?? '',
  mode: t.fixed ? 'fixe' : 'auto',
  jour: t.scheduled_date ?? '',
  rappel: versChampLocal(t.remind_at),
})

/** Champs changés par rapport à la saisie de départ, au format de la fonction `taches`. */
export const changements = (avant, apres) => {
  const champs = {}
  if (apres.title.trim() !== avant.title) champs.title = apres.title.trim()
  if (apres.deadline !== avant.deadline) champs.deadline = apres.deadline || null
  if (apres.priority !== avant.priority) champs.priority = apres.priority
  if (apres.points !== avant.points && apres.points !== null) champs.points = apres.points
  if (apres.notes.trim() !== avant.notes.trim()) champs.notes = apres.notes.trim() || null
  if (apres.mode !== avant.mode || (apres.mode === 'fixe' && apres.jour !== avant.jour)) {
    champs.fixe = apres.mode === 'fixe'
    if (champs.fixe) champs.jour = apres.jour
  }
  if (apres.rappel !== avant.rappel) champs.rappel = apres.rappel || null
  return champs
}

/** Raison qui empêche d'enregistrer, sinon null. */
export const raisonEdition = (saisie) => {
  if (saisie.title.trim() === '') return "Écris ce qu'il faut faire."
  if (saisie.mode === 'fixe' && !saisie.jour) return 'Choisis le jour.'
  return null
}
