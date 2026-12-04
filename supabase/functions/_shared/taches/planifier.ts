// Planification des tâches : à quel jour va chaque tâche à faire.
// TypeScript pur, sans import Deno ni npm : l'Edge Function `taches` et le front
// l'importent tous les deux. Dates calendaires yyyy-MM-dd du fuseau de l'utilisateur.
//
// Règles :
// - Chaque jour a une capacité en points (semaine, weekend). Une tâche vaut 1 à 3
//   points ; tant que l'IA n'a pas estimé, elle compte pour POINTS_PAR_DEFAUT.
// - Une tâche faite compte toujours dans la capacité du jour où elle était prévue,
//   même faite en avance : ce jour-là ne récupère pas sa place.
// - Les tâches figées ne bougent pas : celles d'aujourd'hui une fois la journée lancée,
//   et celles posées sur un jour fixe (aujourd'hui ou après).
// - Ordre de placement : deadline proche (sous URGENCE_JOURS), puis priorité
//   (haute, normale, basse), puis nombre de reports, puis deadline, puis ancienneté.
// - Une tâche glissée à la main (option `epinglee`) passe en premier sur son jour
//   pour ce calcul seulement ; les autres tâches de ce jour se décalent si besoin.
//   Aux calculs suivants, elle redevient automatique.
// - Une grosse tâche (3 points) va le weekend, sauf si la deadline tombe avant.
// - Chaque tâche prend le premier jour qui a la place. Si aucun jour avant sa
//   deadline n'a la place, elle va sur le jour le moins chargé avant la deadline
//   et elle est signalée (depasse).

import { addDaysISO, dayOfWeek } from "../training/weeks.ts"

export const POINTS_PAR_DEFAUT = 2
export const GROSSE_TACHE = 3
export const URGENCE_JOURS = 7
const HORIZON_JOURS = 366

export interface Capacite {
  semaine: number
  weekend: number
}

export type Priorite = "haute" | "normale" | "basse"
export const PRIORITES: readonly Priorite[] = ["haute", "normale", "basse"]

export interface Tache {
  id: string
  points: number | null
  priority: Priorite
  deadline: string | null
  scheduled_date: string | null
  status: "todo" | "done"
  done_on: string | null
  postpone_count: number
  created_at: string
  /** Jour fixe : la tâche reste sur scheduled_date. */
  fixed?: boolean
}

export interface Placement {
  scheduled_date: string
  /** Placée au-delà de la capacité du jour, ou après une deadline déjà passée. */
  depasse: boolean
}

export interface Epinglee {
  id: string
  jour: string
}

export interface Options {
  /** Aujourd'hui, yyyy-MM-dd. */
  aujourdhui: string
  /**
   * Vrai une fois la journée lancée : les tâches d'aujourd'hui sont figées et une
   * nouvelle tâche ne va aujourd'hui que si sa deadline l'y oblige.
   * Faux pour le recalcul de la nuit, qui construit la journée.
   */
  journeeLancee: boolean
  /**
   * Tâche glissée à la main sur un jour, ou tâches posées sur un jour souple : placées
   * là en premier, pour ce calcul seulement.
   */
  epinglee?: Epinglee | Epinglee[]
}

export const estWeekend = (jour: string): boolean => dayOfWeek(jour) >= 6

export const capaciteDu = (jour: string, capacite: Capacite): number =>
  estWeekend(jour) ? capacite.weekend : capacite.semaine

export const pointsDe = (t: Pick<Tache, "points">): number => t.points ?? POINTS_PAR_DEFAUT

const rangPriorite = (t: Tache): number => {
  const rang = PRIORITES.indexOf(t.priority)
  return rang === -1 ? 1 : rang
}

const estUrgente = (t: Tache, debut: string): boolean =>
  t.deadline !== null && t.deadline <= addDaysISO(debut, URGENCE_JOURS)

/** Ordre de placement, stable : un même état donne toujours le même planning. */
export const ordreDePlacement = (taches: Tache[], debut: string): Tache[] =>
  [...taches].sort((a, b) => {
    const ua = estUrgente(a, debut)
    const ub = estUrgente(b, debut)
    if (ua !== ub) return ua ? -1 : 1
    if (ua && ub && a.deadline !== b.deadline) return a.deadline! < b.deadline! ? -1 : 1
    if (rangPriorite(a) !== rangPriorite(b)) return rangPriorite(a) - rangPriorite(b)
    if (a.postpone_count !== b.postpone_count) return b.postpone_count - a.postpone_count
    if (a.deadline !== b.deadline) {
      if (a.deadline === null) return 1
      if (b.deadline === null) return -1
      return a.deadline < b.deadline ? -1 : 1
    }
    if (a.created_at !== b.created_at) return a.created_at < b.created_at ? -1 : 1
    return a.id < b.id ? -1 : 1
  })

/**
 * Tâches figées : à faire, prévues aujourd'hui une fois la journée lancée, ou posées
 * sur un jour fixe à venir. Les tâches en retard (prévues avant aujourd'hui) ne sont
 * jamais figées.
 */
export const estFigee = (t: Tache, options: Options): boolean =>
  t.status === "todo" && t.scheduled_date !== null && (
    (options.journeeLancee && t.scheduled_date === options.aujourdhui) ||
    (t.fixed === true && t.scheduled_date >= options.aujourdhui)
  )

/** Tâches à faire restées sur un jour passé : le recalcul de la nuit les reporte. */
export const tachesEnRetard = (taches: Tache[], aujourdhui: string): string[] =>
  taches
    .filter((t) => t.status === "todo" && t.scheduled_date !== null && t.scheduled_date < aujourdhui)
    .map((t) => t.id)

/**
 * Calcule le jour de chaque tâche à faire non figée.
 * Renvoie une entrée par tâche replacée (les figées et les faites n'y sont pas).
 */
export const planifier = (
  taches: Tache[],
  capacite: Capacite,
  options: Options,
): Map<string, Placement> => {
  const { aujourdhui, journeeLancee, epinglee } = options
  const charge = new Map<string, number>()
  const ajouter = (jour: string, points: number) => charge.set(jour, (charge.get(jour) ?? 0) + points)
  const reste = (jour: string) => capaciteDu(jour, capacite) - (charge.get(jour) ?? 0)

  for (const t of taches) {
    if (t.status === "done") {
      const jour = t.scheduled_date ?? t.done_on
      if (jour !== null && jour >= aujourdhui) ajouter(jour, pointsDe(t))
    }
    if (estFigee(t, options)) ajouter(t.scheduled_date!, pointsDe(t))
  }

  const placements = new Map<string, Placement>()
  const epinglees = epinglee === undefined ? [] : Array.isArray(epinglee) ? epinglee : [epinglee]
  const epingles = new Set<Tache>()
  for (const e of epinglees) {
    const epingle = taches.find((t) => t.id === e.id && t.status === "todo")
    if (!epingle || epingles.has(epingle)) continue
    epingles.add(epingle)
    // Retirée de la charge d'aujourd'hui si elle y était figée, puis posée sur son jour.
    if (estFigee(epingle, options)) ajouter(epingle.scheduled_date!, -pointsDe(epingle))
    const depasse = reste(e.jour) < pointsDe(epingle)
    ajouter(e.jour, pointsDe(epingle))
    placements.set(epingle.id, { scheduled_date: e.jour, depasse })
  }

  const aPlacer = taches.filter((t) => t.status === "todo" && !estFigee(t, options) && !epingles.has(t))
  const debutNormal = journeeLancee ? addDaysISO(aujourdhui, 1) : aujourdhui

  for (const t of ordreDePlacement(aPlacer, debutNormal)) {
    const points = pointsDe(t)
    // Une deadline aujourd'hui autorise aujourd'hui même si la journée est lancée.
    const debut = t.deadline !== null && t.deadline < debutNormal ? aujourdhui : debutNormal
    const placement = placerUne(t, points, debut, capacite, reste)
    ajouter(placement.scheduled_date, points)
    placements.set(t.id, placement)
  }
  return placements
}

const placerUne = (
  t: Tache,
  points: number,
  debut: string,
  capacite: Capacite,
  reste: (jour: string) => number,
): Placement => {
  // Deadline déjà passée : le plus tôt possible, signalée.
  if (t.deadline !== null && t.deadline < debut) return { scheduled_date: debut, depasse: true }

  // Une tâche plus grosse que la capacité d'un jour tient sur ce jour s'il est vide.
  const tient = (jour: string) => {
    const r = reste(jour)
    return r >= points || r === capaciteDu(jour, capacite)
  }
  const limite = t.deadline ?? addDaysISO(debut, HORIZON_JOURS)
  const premier = (accepte: (jour: string) => boolean): string | null => {
    for (let jour = debut; jour <= limite; jour = addDaysISO(jour, 1)) {
      if (accepte(jour) && tient(jour)) return jour
    }
    return null
  }

  const jour = points >= GROSSE_TACHE
    ? premier(estWeekend) ?? premier(() => true)
    : premier(() => true)
  if (jour !== null) return { scheduled_date: jour, depasse: false }

  // Rien avant la deadline : le jour le moins chargé jusqu'à elle (le plus tôt à égalité).
  let meilleur = debut
  for (let j = debut; j <= limite; j = addDaysISO(j, 1)) {
    if (reste(j) > reste(meilleur)) meilleur = j
  }
  return { scheduled_date: meilleur, depasse: true }
}
