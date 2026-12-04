// Tests de l'ordre des tâches dans un jour. Exécution : deno test ordre_test.ts
import { assertEquals } from "jsr:@std/assert@1"
import { positionEntre } from "./ordre.ts"

const jour = [{ id: "a", position: 1 }, { id: "b", position: 2 }, { id: "c", position: 4 }]

Deno.test("devant une tâche : au milieu de ses deux voisines", () => {
  assertEquals(positionEntre(jour, "b"), 1.5)
  assertEquals(positionEntre(jour, "c"), 3)
})

Deno.test("devant la première : au-dessus", () => {
  assertEquals(positionEntre(jour, "a"), 0)
})

Deno.test("en dernier : après la dernière, ou 0 dans un jour vide", () => {
  assertEquals(positionEntre(jour, null), 5)
  assertEquals(positionEntre(jour, "inconnue"), 5)
  assertEquals(positionEntre([], null), 0)
})
