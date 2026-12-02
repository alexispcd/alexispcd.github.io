// Rappels des tâches : quand prévenir et quoi dire. TypeScript pur.

const FORMAT_PARIS = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Paris",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  hourCycle: "h23",
  weekday: "short",
})

/** Jour (yyyy-MM-dd), heure et week-end à Paris pour un instant donné. */
export const momentParis = (instant: Date): { jour: string; heure: number; weekend: boolean } => {
  const parts = Object.fromEntries(FORMAT_PARIS.formatToParts(instant).map((p) => [p.type, p.value]))
  return {
    jour: `${parts.year}-${parts.month}-${parts.day}`,
    heure: Number(parts.hour),
    weekend: parts.weekday === "Sat" || parts.weekday === "Sun",
  }
}

/** Heure entière d'un champ time Postgres (« 18:00:00 » donne 18), null si illisible. */
export const heureDe = (valeur: string | null): number | null => {
  const m = /^(\d{1,2}):/.exec(valeur ?? "")
  return m ? Number(m[1]) : null
}

/** Vrai si l'heure de Paris est celle du rappel du jour (semaine ou week-end). */
export const estHeureDuRappel = (
  instant: Date,
  reglages: { notify_weekday_at: string | null; notify_weekend_at: string | null },
): boolean => {
  const { heure, weekend } = momentParis(instant)
  return heureDe(weekend ? reglages.notify_weekend_at : reglages.notify_weekday_at) === heure
}

const MAX_TITRES = 3

/**
 * Texte du rappel, ou null s'il ne reste rien à faire aujourd'hui.
 * « Encore 2 tâches aujourd'hui : A, B » ; au-delà de 3 titres, « et 2 autres ».
 */
export const texteRappel = (titres: string[]): { titre: string; texte: string } | null => {
  if (titres.length === 0) return null
  const n = titres.length
  const vus = titres.slice(0, MAX_TITRES).join(", ")
  const reste = n - MAX_TITRES
  const suite = reste > 0 ? ` et ${reste} autre${reste > 1 ? "s" : ""}` : ""
  return {
    titre: n === 1 ? "Encore 1 tâche aujourd'hui" : `Encore ${n} tâches aujourd'hui`,
    texte: `${vus}${suite}`,
  }
}
