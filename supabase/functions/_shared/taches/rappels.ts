// Rappels des tâches : quand prévenir et quoi dire. TypeScript pur.

const FORMAT_PARIS = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Paris",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  weekday: "short",
})

/** Jour (yyyy-MM-dd), heure, minute et week-end à Paris pour un instant donné. */
export const momentParis = (
  instant: Date,
): { jour: string; heure: number; minute: number; weekend: boolean } => {
  const parts = Object.fromEntries(FORMAT_PARIS.formatToParts(instant).map((p) => [p.type, p.value]))
  return {
    jour: `${parts.year}-${parts.month}-${parts.day}`,
    heure: Number(parts.hour),
    minute: Number(parts.minute),
    weekend: parts.weekday === "Sat" || parts.weekday === "Sun",
  }
}

const HEURE = /^([01]?\d|2[0-3]):([0-5]\d)$/

/** Vrai pour une heure « HH:MM » (ou « H:MM »). */
export const estHeure = (v: unknown): v is string => typeof v === "string" && HEURE.test(v)

/**
 * Instant d'une heure de Paris un jour donné (« 2026-12-03 », « 09:00 »), changement
 * d'heure compris.
 */
export const instantParis = (jour: string, heure: string): Date => {
  const [a, m, j] = jour.split("-").map(Number)
  const [h, mi] = heure.split(":").map(Number)
  const voulu = Date.UTC(a, m - 1, j, h, mi)
  // Écart entre l'heure de Paris et l'UTC autour de cet instant, appliqué deux fois
  // pour retomber juste près d'un changement d'heure.
  let instant = voulu
  for (let i = 0; i < 2; i++) {
    const p = momentParis(new Date(instant))
    const lu = Date.UTC(Number(p.jour.slice(0, 4)), Number(p.jour.slice(5, 7)) - 1, Number(p.jour.slice(8, 10)), p.heure, p.minute)
    instant += voulu - lu
  }
  return new Date(instant)
}

/** « 9h », « 9h30 » : heure de Paris d'un instant. */
export const libelleHeure = (instant: Date): string => {
  const { heure, minute } = momentParis(instant)
  return minute === 0 ? `${heure}h` : `${heure}h${String(minute).padStart(2, "0")}`
}

/** Le cron passe toutes les 5 minutes : le rappel du jour part dans les 5 premières. */
export const PAS_DU_CRON_MIN = 5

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
  const { heure, minute, weekend } = momentParis(instant)
  return minute < PAS_DU_CRON_MIN &&
    heureDe(weekend ? reglages.notify_weekend_at : reglages.notify_weekday_at) === heure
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
