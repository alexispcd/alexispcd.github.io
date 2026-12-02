// Tests des rappels. Exécution : deno test rappels_test.ts
import { assertEquals } from "jsr:@std/assert@1"
import { estHeureDuRappel, heureDe, momentParis, texteRappel } from "./rappels.ts"

const REGLAGES = { notify_weekday_at: "18:00:00", notify_weekend_at: "09:00:00" }

Deno.test("heure de Paris, hiver et été", () => {
  // 2 décembre 2026, 17h UTC : 18h à Paris, un mercredi.
  assertEquals(momentParis(new Date("2026-12-02T17:00:00Z")), { jour: "2026-12-02", heure: 18, weekend: false })
  // 4 juillet 2027, 7h UTC : 9h à Paris, un dimanche.
  assertEquals(momentParis(new Date("2027-07-04T07:00:00Z")), { jour: "2027-07-04", heure: 9, weekend: true })
  // Minuit à Paris : la date est celle de Paris, pas celle d'UTC.
  assertEquals(momentParis(new Date("2026-12-02T23:30:00Z")).jour, "2026-12-03")
})

Deno.test("heure du rappel : 18h en semaine, 9h le week-end", () => {
  assertEquals(estHeureDuRappel(new Date("2026-12-02T17:00:00Z"), REGLAGES), true)
  assertEquals(estHeureDuRappel(new Date("2026-12-02T08:00:00Z"), REGLAGES), false)
  assertEquals(estHeureDuRappel(new Date("2026-12-05T08:00:00Z"), REGLAGES), true)
  assertEquals(estHeureDuRappel(new Date("2026-12-05T17:00:00Z"), REGLAGES), false)
  assertEquals(heureDe(null), null)
})

Deno.test("texte du rappel", () => {
  assertEquals(texteRappel([]), null)
  assertEquals(texteRappel(["Appeler le garage"]), { titre: "Encore 1 tâche aujourd'hui", texte: "Appeler le garage" })
  assertEquals(texteRappel(["A", "B", "C", "D", "E"]), { titre: "Encore 5 tâches aujourd'hui", texte: "A, B, C et 2 autres" })
  assertEquals(texteRappel(["A", "B", "C", "D"])?.texte, "A, B, C et 1 autre")
})
