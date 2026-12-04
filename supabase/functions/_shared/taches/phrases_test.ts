// Tests des phrases renvoyées après une commande. Exécution : deno test phrases_test.ts
import { assertEquals } from "jsr:@std/assert@1"
import { enumeration, PAS_TROUVEE, phraseAjouts, phraseCibles, phraseListe, texteRecurrence } from "./phrases.ts"

const AUJ = "2026-12-02" // mercredi

Deno.test("énumération", () => {
  assertEquals(enumeration(["A"]), "A")
  assertEquals(enumeration(["A", "B"]), "A et B")
  assertEquals(enumeration(["A", "B", "C"]), "A, B et C")
})

Deno.test("récurrences", () => {
  assertEquals(texteRecurrence({ unite: "week", nombre: 1, debut: "2026-12-07" }, AUJ), "tous les lundis")
  assertEquals(texteRecurrence({ unite: "day", nombre: 1, debut: AUJ }, AUJ), "tous les jours, à partir d'aujourd'hui")
  assertEquals(texteRecurrence({ unite: "week", nombre: 2, debut: "2026-12-03" }, AUJ), "toutes les 2 semaines, à partir de demain")
  assertEquals(texteRecurrence({ unite: "month", nombre: 1, debut: "2026-12-05" }, AUJ), "tous les mois, à partir du samedi 5 décembre")
})

Deno.test("ajouts", () => {
  const a = { titre: "A", jour: null, rappel: null, recurrence: null }
  assertEquals(phraseAjouts([a], AUJ), "Ajoutée.")
  assertEquals(phraseAjouts([{ ...a, jour: "2026-12-03", rappel: "2026-12-03T08:00:00.000Z" }], AUJ), "Ajoutée pour demain, rappel à 9h.")
  assertEquals(
    phraseAjouts([{ ...a, jour: "2026-12-04", rappel: "2026-12-03T17:00:00.000Z" }], AUJ),
    "Ajoutée pour vendredi 4 décembre, rappel demain à 18h.",
  )
  assertEquals(phraseAjouts([{ ...a, recurrence: { unite: "week", nombre: 1, debut: "2026-12-07" } }], AUJ), "Ajoutée, tous les lundis.")
  assertEquals(phraseAjouts([a, { ...a, titre: "B" }], AUJ), "2 tâches ajoutées : A et B.")
})

Deno.test("cibles et liste", () => {
  assertEquals(phraseCibles("terminer", []), PAS_TROUVEE)
  assertEquals(phraseCibles("terminer", ["Appeler le garage"]), "« Appeler le garage » cochée.")
  assertEquals(phraseCibles("supprimer", ["A", "B"]), "2 tâches supprimées : A et B.")
  assertEquals(phraseCibles("deplacer", ["A"], "2026-12-07", AUJ), "« A » déplacée à lundi 7 décembre.")
  assertEquals(phraseListe([], "2026-12-03", AUJ), "Rien de prévu demain.")
  assertEquals(phraseListe(["A", "B"], AUJ, AUJ), "Aujourd'hui : A et B.")
})
