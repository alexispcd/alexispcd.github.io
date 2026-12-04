// Prompts et lecture des réponses de l'IA pour les tâches. TypeScript pur.
// L'appel lui-même passe par _shared/anthropic.ts, dans l'Edge Function.

import { extractJson } from "../extract-json.ts"
import { addDaysISO, dayOfWeek } from "../training/weeks.ts"
import { estHeure } from "./rappels.ts"
import { estDate, echeanceSuivante, type Unite } from "./recurrences.ts"

/** Estimation : rapide et peu chère. */
export const MODELE_ESTIMATION = "claude-haiku-4-5"
/** Sous-étapes et explication : plus soignées. */
export const MODELE_EXPLICATION = "claude-sonnet-4-6"

export const MAX_ETAPES = 8

export interface Etape {
  titre: string
  fait: boolean
}

export const SYSTEME_ESTIMATION = [
  "Tu estimes l'effort d'une tâche personnelle, notée de 1 à 3.",
  "1 : rapide et simple, moins de 15 minutes (un appel, un mail, un achat en ligne).",
  "2 : demande de la concentration ou jusqu'à une heure (un dossier simple, un rangement).",
  "3 : grosse tâche, plus d'une heure ou plusieurs étapes (une démarche administrative longue, un gros bricolage).",
  'Réponds uniquement en JSON : {"points": 1}.',
].join("\n")

export const messageEstimation = (titre: string, notes: string | null): string =>
  notes ? `Tâche : ${titre}\nPrécisions : ${notes}` : `Tâche : ${titre}`

/** Points lus dans la réponse, ou null si elle est illisible. */
export const lirePoints = (brut: string): 1 | 2 | 3 | null => {
  try {
    const points = JSON.parse(extractJson(brut))?.points
    return points === 1 || points === 2 || points === 3 ? points : null
  } catch {
    return null
  }
}

export const SYSTEME_EXPLICATION = [
  "Tu aides quelqu'un qui procrastine à faire une tâche personnelle, en France.",
  `Découpe la tâche en 2 à ${MAX_ETAPES} étapes concrètes, courtes, qui commencent par un verbe.`,
  "Puis explique comment la faire : où aller, quoi préparer, les pièges à éviter.",
  "Tutoie. Français simple. Aucun tiret long. Pas de markdown dans les textes.",
  "Si tu n'es pas sûr d'un détail (un site officiel, un délai), dis-le plutôt que d'inventer.",
  'Réponds uniquement en JSON : {"etapes": ["..."], "explication": "..."}.',
].join("\n")

export const messageExplication = messageEstimation

/** Étapes et explication lues dans la réponse, ou null si elle est illisible. */
export const lireExplication = (brut: string): { etapes: Etape[]; explication: string } | null => {
  try {
    const data = JSON.parse(extractJson(brut))
    const explication = typeof data?.explication === "string" ? nettoyer(data.explication) : ""
    const etapes = Array.isArray(data?.etapes)
      ? data.etapes
        .filter((e: unknown): e is string => typeof e === "string" && e.trim() !== "")
        .slice(0, MAX_ETAPES)
        .map((titre: string) => ({ titre: nettoyer(titre).slice(0, 200), fait: false }))
      : []
    if (etapes.length === 0 || explication === "") return null
    return { etapes, explication: explication.slice(0, 4000) }
  } catch {
    return null
  }
}

/** Retire les tirets longs que le modèle glisserait malgré la consigne. */
const nettoyer = (texte: string): string => texte.replace(/\s*[\u2013\u2014]\s*/g, ", ").trim()

// ── Lecture d'une phrase libre (vocal, champ d'un jour) ───────────────────────

export type Priorite = "haute" | "normale" | "basse"

/** Récurrence dite dans la phrase : la première échéance est `debut`. */
export interface RecurrenceDite {
  unite: Unite
  nombre: number
  debut: string
}

/** Une tâche à ajouter, lue dans la phrase. */
export interface TacheDite {
  titre: string
  /** Jour dit (« demain », « jeudi »). */
  jour: string | null
  /** Jour dit avec un mot souple (« si possible », « plutôt ») : posé ce jour-là, pas fixé. */
  jourSouple: boolean
  /** Date limite : le planning la place ce jour-là ou avant. */
  echeance: string | null
  /** Heure de la notification, « HH:MM », heure de Paris. */
  heure: string | null
  /** Jour de la notification quand ce n'est pas celui de la tâche (« la veille »). */
  rappelJour: string | null
  priorite: Priorite
  points: 1 | 2 | 3 | null
  precisions: string | null
  recurrence: RecurrenceDite | null
}

/** Ce que demande la phrase. Les cibles sont des numéros de la liste des tâches à faire (à partir de 1). */
export type Commande =
  | { intention: "ajouter"; taches: TacheDite[] }
  | { intention: "terminer" | "supprimer"; cibles: number[] }
  | { intention: "deplacer"; cibles: number[]; jour: string }
  | { intention: "lister"; jour: string }

export const MAX_TACHES_DITES = 10
/** Tâches à faire montrées au modèle pour cocher, déplacer ou supprimer. */
export const MAX_TACHES_LISTEES = 80

const JOURS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"]
const CALENDRIER_JOURS = 62

/** Les deux mois qui viennent, une ligne par jour : le modèle n'a pas à calculer de date. */
export const calendrier = (aujourdhui: string): string => {
  const lignes = []
  for (let i = 0; i < CALENDRIER_JOURS; i++) {
    const jour = addDaysISO(aujourdhui, i)
    const nom = JOURS[dayOfWeek(jour) - 1]
    const repere = i === 0 ? " (aujourd'hui)" : i === 1 ? " (demain)" : i === 2 ? " (après-demain)" : ""
    lignes.push(`${nom} ${jour}${repere}`)
  }
  return lignes.join("\n")
}

export const SYSTEME_COMMANDE = [
  "Tu lis une phrase dictée ou tapée en français pour une liste de tâches personnelles, et tu dis ce qu'elle demande.",
  "intention :",
  "- ajouter : une ou plusieurs tâches à faire (cas par défaut, même sans verbe d'ordre : « appeler le garage » est une tâche à ajouter).",
  "- terminer : la personne dit qu'elle a fait quelque chose (« j'ai appelé le garage », « c'est fait pour le pain », « coche le garage »).",
  "- deplacer : elle veut changer le jour d'une tâche déjà dans la liste (« décale le garage à lundi »).",
  "- supprimer : elle veut retirer une tâche de la liste (« supprime », « enlève », « annule »).",
  "- lister : elle demande ce qu'elle a à faire (« qu'est-ce que j'ai aujourd'hui », « mes tâches de demain »).",
  "",
  "Pour ajouter, une entrée par tâche dans taches (plusieurs tâches dans la phrase : plusieurs entrées, " + MAX_TACHES_DITES + " au plus) :",
  "- titre : la tâche seule, courte, avec une majuscule, sans date, heure, récurrence ni priorité. Garde les mots de la personne.",
  "- jour : si un jour précis est dit pour la faire (« demain », « jeudi », « le 12 »), la date yyyy-MM-dd du calendrier fourni ; pour une date au-delà du calendrier, calcule-la. Sinon null.",
  "- jour_souple : true si ce jour est dit avec souplesse (« si possible », « plutôt », « vers », « idéalement », « dans l'idéal »), sinon false.",
  "- echeance : si une date limite est dite (« avant jeudi », « d'ici vendredi », « au plus tard le 12 »), la date yyyy-MM-dd. Sinon null. Un jour et une échéance peuvent être dits ensemble.",
  "- heure : heure dite pour la tâche ou pour le rappel (« à 9h », « pour 14h30 »), au format HH:MM. Sinon null.",
  "- rappel_jour : si le rappel est demandé un autre jour que celui de la tâche (« rappelle-moi la veille », « rappel mercredi »), la date yyyy-MM-dd. Sinon null.",
  "- priorite : haute si c'est urgent, important ou prioritaire ; basse si « quand j'ai le temps », « pas pressé » ; sinon normale.",
  "- points : l'effort de 1 à 3. 1 : moins de 15 minutes. 2 : jusqu'à une heure. 3 : plus d'une heure ou plusieurs étapes.",
  "- precisions : les détails utiles qui ne sont pas le titre, sinon null.",
  "- recurrence : si la tâche revient (« tous les lundis », « chaque mois le 5 », « toutes les deux semaines », « tous les jours »), {\"unite\": \"day\" | \"week\" | \"month\", \"nombre\": 1, \"debut\": première date yyyy-MM-dd à partir d'aujourd'hui}. Sinon null.",
  "",
  "Pour terminer, deplacer et supprimer : cibles, les numéros des tâches de la liste fournie qui correspondent sans doute possible. Aucune ne correspond : cibles vide.",
  "Pour deplacer et lister : jour, la date yyyy-MM-dd demandée (aujourd'hui si aucun jour n'est dit pour lister).",
  "Aucun tiret long.",
  "Réponds uniquement en JSON, par exemple :",
  '{"intention": "ajouter", "taches": [{"titre": "...", "jour": null, "jour_souple": false, "echeance": null, "heure": null, "rappel_jour": null, "priorite": "normale", "points": 2, "precisions": null, "recurrence": null}]}',
  '{"intention": "terminer", "cibles": [2]}',
  '{"intention": "deplacer", "cibles": [1], "jour": "2026-12-07"}',
  '{"intention": "lister", "jour": "2026-12-04"}',
].join("\n")

/** Une tâche à faire de la liste montrée au modèle. */
export interface TacheListee {
  titre: string
  jour: string | null
}

export const messageCommande = (texte: string, aujourdhui: string, liste: TacheListee[]): string => {
  const taches = liste.length === 0
    ? "(aucune)"
    : liste.map((t, i) => `${i + 1}. ${t.titre}${t.jour ? ` (prévue le ${t.jour})` : ""}`).join("\n")
  return `Calendrier :\n${calendrier(aujourdhui)}\n\nTâches à faire :\n${taches}\n\nPhrase : ${texte}`
}

const datePossible = (v: unknown, aujourdhui: string): string | null =>
  estDate(v) && v >= aujourdhui ? v : null

const texteCourt = (v: unknown, max: number): string | null => {
  if (typeof v !== "string") return null
  const t = nettoyer(v).slice(0, max)
  return t === "" ? null : t
}

const UNITES_DITES: readonly Unite[] = ["day", "week", "month"]

const lireRecurrence = (v: unknown, aujourdhui: string): RecurrenceDite | null => {
  if (!v || typeof v !== "object") return null
  const r = v as Record<string, unknown>
  const nombre = typeof r.nombre === "number" && Number.isInteger(r.nombre) && r.nombre >= 1 && r.nombre <= 365 ? r.nombre : null
  const debut = datePossible(r.debut, aujourdhui)
  if (!UNITES_DITES.includes(r.unite as Unite) || !nombre || !debut) return null
  return { unite: r.unite as Unite, nombre, debut }
}

const lireTacheDite = (v: unknown, aujourdhui: string): TacheDite | null => {
  if (!v || typeof v !== "object") return null
  const d = v as Record<string, unknown>
  const titre = texteCourt(d.titre, 200)
  if (!titre) return null
  const recurrence = lireRecurrence(d.recurrence, aujourdhui)
  // Une tâche qui revient suit sa récurrence : pas de jour propre.
  const jour = recurrence ? null : datePossible(d.jour, aujourdhui)
  return {
    titre,
    jour,
    jourSouple: jour !== null && d.jour_souple === true,
    echeance: recurrence ? null : datePossible(d.echeance, aujourdhui),
    heure: estHeure(d.heure) ? d.heure.padStart(5, "0") : null,
    rappelJour: recurrence ? null : datePossible(d.rappel_jour, aujourdhui),
    priorite: d.priorite === "haute" || d.priorite === "basse" ? d.priorite : "normale",
    points: d.points === 1 || d.points === 2 || d.points === 3 ? d.points : null,
    precisions: texteCourt(d.precisions, 2000),
    recurrence,
  }
}

/** Numéros valides (1 à n), sans doublon. */
const lireCibles = (v: unknown, n: number): number[] =>
  Array.isArray(v)
    ? [...new Set(v.filter((c): c is number => typeof c === "number" && Number.isInteger(c) && c >= 1 && c <= n))]
    : []

/**
 * Commande vérifiée champ par champ, depuis un objet déjà lu (réponse du modèle, ou
 * commande envoyée telle quelle par le Raccourci). null si elle est inutilisable :
 * l'appelant ajoute alors la phrase telle quelle.
 * - n : nombre de tâches de la liste montrée (pour les cibles).
 */
export const verifierCommande = (data: unknown, aujourdhui: string, n: number): Commande | null => {
  if (!data || typeof data !== "object") return null
  const d = data as Record<string, unknown>
  switch (d.intention) {
    case "terminer":
    case "supprimer":
      return { intention: d.intention, cibles: lireCibles(d.cibles, n) }
    case "deplacer": {
      const jour = datePossible(d.jour, aujourdhui)
      return jour ? { intention: "deplacer", cibles: lireCibles(d.cibles, n), jour } : null
    }
    case "lister":
      return { intention: "lister", jour: datePossible(d.jour, aujourdhui) ?? aujourdhui }
    default: {
      const taches = Array.isArray(d.taches)
        ? d.taches.slice(0, MAX_TACHES_DITES).map((t) => lireTacheDite(t, aujourdhui)).filter((t): t is TacheDite => t !== null)
        : []
      return taches.length > 0 ? { intention: "ajouter", taches } : null
    }
  }
}

/** Commande lue dans la réponse du modèle, ou null si elle est illisible. */
export const lireCommande = (brut: string, aujourdhui: string, n: number): Commande | null => {
  try {
    return verifierCommande(JSON.parse(extractJson(brut)), aujourdhui, n)
  } catch {
    return null
  }
}

/** La phrase telle quelle, quand le modèle ne répond pas : une tâche, 2 points. */
export const commandeDeSecours = (texte: string): Commande => ({
  intention: "ajouter",
  taches: [{
    titre: texte.slice(0, 200), jour: null, jourSouple: false, echeance: null, heure: null, rappelJour: null,
    priorite: "normale", points: null, precisions: null, recurrence: null,
  }],
})

/** Où et quand poser une tâche dite. */
export interface Pose {
  scheduled_date: string | null
  fixed: boolean
  /** Posée sur ce jour pour ce calcul seulement (jour souple, ou champ d'un jour sans épingle). */
  epinglee: string | null
  /** Instant ISO du rappel, s'il est à venir. */
  remind_at: string | null
  /** Récurrence : la tâche porte sa première échéance, la suivante va dans next_on. */
  deadline: string | null
  prochaine: string | null
}

/**
 * Jour, jour fixe et rappel d'une tâche dite.
 * - Jour dit : fixé, ou seulement posé là s'il est souple.
 * - Sinon le jour du champ (app) : fixé si `fixe`, sinon posé là.
 * - Sinon une heure seule : la tâche est pour aujourd'hui, fixée.
 * - Rappel : à l'heure dite, le jour du rappel s'il est dit, sinon celui de la tâche ;
 *   un jour de rappel sans heure prend 9h. Rien s'il est passé.
 * - Récurrence : première échéance en deadline, sans jour ni rappel.
 * - instantParis : passé en paramètre (rappels.ts), pour garder ce calcul pur.
 */
export const poseDe = (
  t: TacheDite,
  contexte: { aujourdhui: string; jourChamp: string | null; fixe: boolean; maintenant: Date },
  instantParis: (jour: string, heure: string) => Date,
): Pose => {
  if (t.recurrence) {
    return {
      scheduled_date: null, fixed: false, epinglee: null, remind_at: null,
      deadline: t.recurrence.debut,
      prochaine: echeanceSuivante(t.recurrence.debut, t.recurrence.unite, t.recurrence.nombre),
    }
  }
  const { aujourdhui, jourChamp, fixe, maintenant } = contexte
  let jour: string | null = null
  let fixed = false
  if (t.jour) {
    jour = t.jour
    fixed = !t.jourSouple
  } else if (jourChamp) {
    jour = jourChamp
    fixed = fixe
  } else if (t.heure && !t.rappelJour) {
    jour = aujourdhui
    fixed = true
  }
  const jourRappel = t.rappelJour ?? jour
  const heureRappel = t.heure ?? (t.rappelJour ? "09:00" : null)
  let remind_at: string | null = null
  if (jourRappel && heureRappel) {
    const instant = instantParis(jourRappel, heureRappel)
    if (instant.getTime() > maintenant.getTime()) remind_at = instant.toISOString()
  }
  return {
    scheduled_date: jour,
    fixed,
    epinglee: jour && !fixed ? jour : null,
    remind_at,
    deadline: t.echeance,
    prochaine: null,
  }
}
