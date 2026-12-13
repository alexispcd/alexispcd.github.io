// Tests de Modifier le plan (lot T4).
// Lancement : deno test --allow-all supabase/functions/_shared/training/

import { assertEquals } from "jsr:@std/assert"
import {
  consigneModifications, dateCourseMin, lireModifications, plageRegeneration, toucheAllures, type PlanActuel,
} from "./modification.ts"

// Pr 10k : début lun 5 oct 2026, course dim 20 déc, 11 semaines.
const PLAN: PlanActuel = {
  start_date: "2026-10-05",
  race_name: "Pr 10k",
  race_date: "2026-12-20",
  race_distance_m: 10000,
  race_elevation_m: null,
  goal_time_sec: 2640,
  fitness_snapshot: { source: "coros", vma_kmh: 16.6, vo2max: 58 },
  notes: null,
}

Deno.test("plage : de la semaine suivante à la dernière", () => {
  // Dimanche 13 déc : semaine 10 en cours, seule la 11 est régénérée.
  assertEquals(plageRegeneration("2026-10-05", "2026-12-20", "2026-12-13"), { from: 11, last: 11 })
  // Mercredi 21 oct : semaine 3 en cours.
  assertEquals(plageRegeneration("2026-10-05", "2026-12-20", "2026-10-21"), { from: 4, last: 11 })
})

Deno.test("plage : course déplacée plus tard, semaines en plus", () => {
  assertEquals(plageRegeneration("2026-10-05", "2027-01-10", "2026-12-13"), { from: 11, last: 14 })
})

Deno.test("plage : semaine de course en cours, rien à régénérer", () => {
  assertEquals(plageRegeneration("2026-10-05", "2026-12-20", "2026-12-16"), { from: 12, last: 11 })
})

Deno.test("plage : plan pas encore commencé, dès la semaine 1", () => {
  assertEquals(plageRegeneration("2026-12-21", "2027-02-14", "2026-12-13"), { from: 1, last: 8 })
})

Deno.test("date de course au plus tôt le lundi suivant", () => {
  assertEquals(dateCourseMin("2026-12-13"), "2026-12-14")
  assertEquals(dateCourseMin("2026-12-14"), "2026-12-21")
})

Deno.test("lecture : champs inchangés retirés, changés gardés", () => {
  const r = lireModifications({ race_name: " Pr 10k ", goal_time_sec: 2592, race_elevation_m: 0 }, PLAN, "2026-12-13")
  assertEquals(r, { modifications: { goal_time_sec: 2592 } })
})

Deno.test("lecture : refus lisibles", () => {
  assertEquals(lireModifications({ race_date: "2026-12-13" }, PLAN, "2026-12-13"), { erreur: "Choisis une date de course à partir de lundi prochain." })
  assertEquals(lireModifications({ race_name: "" }, PLAN, "2026-12-13"), { erreur: "Indique le nom de ta course." })
  assertEquals(lireModifications({ fitness_snapshot: { source: "manual", vma_kmh: 30 } }, PLAN, "2026-12-13"), { erreur: "Indique ta VMA, entre 10 et 25 km/h." })
  assertEquals(lireModifications({ source: "garmin" }, PLAN, "2026-12-13"), { erreur: "Source inconnue." })
  assertEquals(lireModifications([], PLAN, "2026-12-13"), { erreur: "Modifications illisibles." })
})

Deno.test("allures : nom et source seuls ne régénèrent pas", () => {
  assertEquals(toucheAllures({ race_name: "10 km de Noël", source: null }), false)
  assertEquals(toucheAllures({ notes: null }), true)
  assertEquals(toucheAllures({ goal_time_sec: 2592 }), true)
})

Deno.test("consigne : changements en clair", () => {
  assertEquals(
    consigneModifications({ goal_time_sec: 2592, race_date: "2027-01-10" }, PLAN),
    "L'athlète a modifié son plan (course déplacée du 2026-12-20 au 2027-01-10, objectif passé de 44:00 à 43:12). Adapte la progression à ces données à jour, en partant de l'historique réel.",
  )
})
