// Tests des rappels. Exécution : deno test rappels_test.ts
import { assertEquals } from "jsr:@std/assert@1"
import {
  estHeure, estHeureDuRappel, heureDe, instantParis, libelleHeure, momentParis, texteRappel,
} from "./rappels.ts"

const REGLAGES = { notify_weekday_at: "18:00:00", notify_weekend_at: "09:00:00" }

Deno.test("heure de Paris, hiver et été", () => {
  // 2 décembre 2026, 17h UTC : 18h à Paris, un mercredi.
  assertEquals(momentParis(new Date("2026-12-02T17:00:00Z")), { jour: "2026-12-02", heure: 18, minute: 0, weekend: false })
  // 4 juillet 2027, 7h UTC : 9h à Paris, un dimanche.
  assertEquals(momentParis(new Date("2027-07-04T07:00:00Z")), { jour: "2027-07-04", heure: 9, minute: 0, weekend: true })
  // Minuit à Paris : la date est celle de Paris, pas celle d'UTC.
  assertEquals(momentParis(new Date("2026-12-02T23:30:00Z")).jour, "2026-12-03")
})

Deno.test("heure du rappel : 18h en semaine, 9h le week-end", () => {
  assertEquals(estHeureDuRappel(new Date("2026-12-02T17:00:00Z"), REGLAGES), true)
  assertEquals(estHeureDuRappel(new Date("2026-12-02T08:00:00Z"), REGLAGES), false)
  assertEquals(estHeureDuRappel(new Date("2026-12-05T08:00:00Z"), REGLAGES), true)
  assertEquals(estHeureDuRappel(new Date("2026-12-05T17:00:00Z"), REGLAGES), false)
  assertEquals(heureDe(null), null)
  // Cron toutes les 5 minutes : seulement dans les 5 premières minutes de l'heure.
  assertEquals(estHeureDuRappel(new Date("2026-12-02T17:04:00Z"), REGLAGES), true)
  assertEquals(estHeureDuRappel(new Date("2026-12-02T17:05:00Z"), REGLAGES), false)
})

Deno.test("instant d'une heure de Paris, hiver, été et changement d'heure", () => {
  assertEquals(instantParis("2026-12-03", "09:00").toISOString(), "2026-12-03T08:00:00.000Z")
  assertEquals(instantParis("2027-07-04", "09:30").toISOString(), "2027-07-04T07:30:00.000Z")
  // Passage à l'heure d'été le 28 mars 2027 à 2h : 10h vaut 8h UTC.
  assertEquals(instantParis("2027-03-28", "10:00").toISOString(), "2027-03-28T08:00:00.000Z")
  assertEquals(instantParis("2027-03-27", "23:15").toISOString(), "2027-03-27T22:15:00.000Z")
  assertEquals(libelleHeure(new Date("2026-12-03T08:00:00Z")), "9h")
  assertEquals(libelleHeure(new Date("2026-12-03T08:30:00Z")), "9h30")
  assertEquals(estHeure("9:05"), true)
  assertEquals(estHeure("24:00"), false)
  assertEquals(estHeure("9h"), false)
})

Deno.test("texte du rappel", () => {
  assertEquals(texteRappel([]), null)
  assertEquals(texteRappel(["Appeler le garage"]), { titre: "Encore 1 tâche aujourd'hui", texte: "Appeler le garage" })
  assertEquals(texteRappel(["A", "B", "C", "D", "E"]), { titre: "Encore 5 tâches aujourd'hui", texte: "A, B, C et 2 autres" })
  assertEquals(texteRappel(["A", "B", "C", "D"])?.texte, "A, B, C et 1 autre")
})
