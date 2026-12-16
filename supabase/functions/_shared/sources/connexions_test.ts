import { assertEquals } from "jsr:@std/assert"
import { refreshSuivant } from "./connexions.ts"

Deno.test("refreshSuivant : le nouveau refresh_token l'emporte toujours", () => {
  assertEquals(refreshSuivant("neuf", "ancien", false), "neuf")
  assertEquals(refreshSuivant("neuf", "ancien", true), "neuf")
})

Deno.test("refreshSuivant : sans nouveau, l'ancien seulement si la source l'autorise", () => {
  assertEquals(refreshSuivant(undefined, "ancien", true), "ancien")
  assertEquals(refreshSuivant("", "ancien", true), "ancien")
  assertEquals(refreshSuivant(undefined, "ancien", false), null)
})
