// Liste de l'accueil de Tâches : une section par jour, d'aujourd'hui au dernier jour
// qui a une tâche. Pur, testé par jours.test.js ; dates yyyy-MM-dd lues en UTC.

import { MOIS_COURTS, formatShortDay, jourLocal } from '../lib/dates.js'
import { positionEntre } from '../../supabase/functions/_shared/taches/ordre.ts'

const JOURS_LONGS = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi']

/** Jours vides montrés après aujourd'hui, pour pouvoir y glisser une tâche. */
export const JOURS_VIDES_MONTRES = 7

export const PRIORITES = [
  { valeur: 'basse', libelle: 'Basse' },
  { valeur: 'normale', libelle: 'Normale' },
  { valeur: 'haute', libelle: 'Haute' },
]

export const libellePriorite = (p) => PRIORITES.find((x) => x.valeur === p)?.libelle ?? 'Normale'

const lire = (iso) => {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d))
}

const ecrire = (date) => date.toISOString().slice(0, 10)

export const ajouterJours = (iso, n) => {
  const date = lire(iso)
  date.setUTCDate(date.getUTCDate() + n)
  return ecrire(date)
}

/** Aujourd'hui dans le fuseau du téléphone. */
export const aujourdhuiLocal = (maintenant = new Date()) => jourLocal(maintenant)

/** « 3 déc ». */
export const dateCourte = (iso) => {
  const date = lire(iso)
  return `${date.getUTCDate()} ${MOIS_COURTS[date.getUTCMonth()]}`
}

/** « Aujourd'hui », « Demain », puis le jour de la semaine (« Jeudi »). */
export const nomJour = (iso, aujourdhui) => {
  if (iso === aujourdhui) return "Aujourd'hui"
  if (iso === ajouterJours(aujourdhui, 1)) return 'Demain'
  return JOURS_LONGS[lire(iso).getUTCDay()]
}

/** Jour où la tâche s'affiche : en retard ou pas encore placée, aujourd'hui. */
export const jourAffiche = (tache, aujourdhui) => {
  const jour = tache.scheduled_date
  return !jour || jour < aujourdhui ? aujourdhui : jour
}

/**
 * Dans un jour : par position (ordre d'arrivée, puis placement à la main), cochée ou
 * non. Miroir de `position` dans `task_items`.
 */
const ordreDansJour = (a, b) => {
  const pa = a.position ?? 0
  const pb = b.position ?? 0
  if (pa !== pb) return pa - pb
  return a.created_at < b.created_at ? -1 : a.created_at > b.created_at ? 1 : 0
}

/**
 * Sections de l'accueil : [{ jour, nom, date, taches }], d'aujourd'hui au dernier
 * jour qui a une tâche. Un jour vide n'apparaît que dans les JOURS_VIDES_MONTRES
 * jours qui suivent aujourd'hui. Les tâches faites avant aujourd'hui sont ignorées.
 */
export const sectionsParJour = (taches, aujourdhui) => {
  const parJour = new Map()
  for (const t of taches) {
    if (t.status === 'done' && (t.scheduled_date ?? t.done_on) < aujourdhui) continue
    const jour = jourAffiche(t, aujourdhui)
    if (!parJour.has(jour)) parJour.set(jour, [])
    parJour.get(jour).push(t)
  }
  const dernier = [...parJour.keys()].sort().at(-1) ?? aujourdhui
  const finVides = ajouterJours(aujourdhui, JOURS_VIDES_MONTRES - 1)
  const fin = dernier > finVides ? dernier : finVides
  const sections = []
  for (let jour = aujourdhui; jour <= fin; jour = ajouterJours(jour, 1)) {
    const liste = parJour.get(jour) ?? []
    if (liste.length === 0 && jour > finVides) continue
    sections.push({
      jour,
      nom: nomJour(jour, aujourdhui),
      date: dateCourte(jour),
      taches: [...liste].sort(ordreDansJour),
    })
  }
  return sections
}

/** « 9h », « 9h30 » : heure locale d'un instant ISO. */
export const libelleHeure = (instant) => {
  const date = new Date(instant)
  const minutes = date.getMinutes()
  return minutes === 0 ? `${date.getHours()}h` : `${date.getHours()}h${String(minutes).padStart(2, '0')}`
}

const majuscule = (texte) => texte.charAt(0).toUpperCase() + texte.slice(1)
const minuscule = (texte) => texte.charAt(0).toLowerCase() + texte.slice(1)

/**
 * Sous-ligne d'une tâche : rappel (« Rappel à 9h »), échéance (« avant le ven 4 déc »),
 * séparés par une virgule, majuscule en tête ; null s'il n'y a rien.
 */
export const sousLigne = (tache) => {
  const parts = []
  if (tache.status === 'todo' && tache.remind_at) parts.push(`rappel à ${libelleHeure(tache.remind_at)}`)
  if (tache.deadline) parts.push(`avant le ${formatShortDay(tache.deadline)}`)
  return parts.length > 0 ? majuscule(parts.join(', ')) : null
}

/**
 * Résumé d'une tâche en tête de sa feuille d'actions : « Faite », sinon le jour
 * (« Aujourd'hui », « Demain », « Jeudi 10 déc », avec « jour fixe »), le rappel,
 * l'échéance, l'effort et la priorité si elle n'est pas normale.
 */
export const resumeTache = (tache, aujourdhui) => {
  const parts = []
  if (tache.status === 'done') {
    parts.push('Faite')
  } else {
    const jour = jourAffiche(tache, aujourdhui)
    const nom = nomJour(jour, aujourdhui)
    parts.push(`${jour === aujourdhui || nom === 'Demain' ? nom : `${nom} ${dateCourte(jour)}`}${tache.fixed ? ', jour fixe' : ''}`)
  }
  const sous = sousLigne(tache)
  if (sous) parts.push(minuscule(sous))
  parts.push(libellePoints(pointsDe(tache)))
  if (tache.priority && tache.priority !== 'normale') parts.push(`priorité ${libellePriorite(tache.priority).toLowerCase()}`)
  return parts.join(', ')
}

/** Points comptés : 2 tant que l'IA n'a pas estimé (miroir de POINTS_PAR_DEFAUT). */
export const pointsDe = (tache) => tache.points ?? 2

export const libellePoints = (p) => `${p} point${p > 1 ? 's' : ''}`

/**
 * Pose localement une tâche sur `jour`, devant la tâche `avant` (null : en dernier), en
 * attendant la réponse du serveur. Les voisines sont celles affichées sur ce jour.
 */
export const deplacerLocal = (taches, id, jour, avant, aujourdhui) => {
  const voisines = taches
    .filter((t) => t.id !== id && jourAffiche(t, aujourdhui) === jour)
    .sort(ordreDansJour)
    .map((t) => ({ id: t.id, position: t.position ?? 0 }))
  const position = positionEntre(voisines, avant)
  return taches.map((t) => (t.id === id ? { ...t, scheduled_date: jour, position } : t))
}

const UNITES = { day: ['jour', 'jours'], week: ['semaine', 'semaines'], month: ['mois', 'mois'] }

/** « Tous les jours », « Toutes les 2 semaines », « Tous les mois ». */
export const libelleRecurrence = (unite, nombre) => {
  const [un, plusieurs] = UNITES[unite] ?? UNITES.day
  const feminin = unite === 'week'
  if (nombre === 1) return `${feminin ? 'Toutes les' : 'Tous les'} ${unite === 'month' ? 'mois' : plusieurs}`
  return `${feminin ? 'Toutes les' : 'Tous les'} ${nombre} ${nombre > 1 ? plusieurs : un}`
}
