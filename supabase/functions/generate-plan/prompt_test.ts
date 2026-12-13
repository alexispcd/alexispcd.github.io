import { assertEquals } from "jsr:@std/assert"
import { formatPreviousRaces } from "./prompt.ts"

Deno.test("formatPreviousRaces : forme de l'assistant et ancienne forme", () => {
  assertEquals(
    formatPreviousRaces([{ name: "Pr Vannes", distance_m: 10000, date: "2026-04-12", time_sec: 2776 }]),
    "  - 10 km du 12 avril 2026 (Pr Vannes) en 46:16",
  )
  assertEquals(
    formatPreviousRaces([{ name: "Auray Vannes", distance_m: 21097, date: "2026-09-13", time_sec: 6324 }]),
    "  - 21.10 km du 13 septembre 2026 (Auray Vannes) en 1:45:24",
  )
  assertEquals(formatPreviousRaces([{ name: "Semi de Lorient", time: "1:41:00" }]), "  - Semi de Lorient en 1:41:00")
  assertEquals(formatPreviousRaces([]), null)
  assertEquals(formatPreviousRaces(null), null)
})
