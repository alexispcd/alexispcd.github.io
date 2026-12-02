// Tests des récurrences et de la lecture des réponses de l'IA. Exécution : deno test recurrences_test.ts
import { assertEquals } from "jsr:@std/assert@1"
import { calendrier, lireAnalyse, lireExplication, lirePoints } from "./ia.ts"
import { ajouterMois, echeancesArrivees, echeanceSuivante, estDate } from "./recurrences.ts"

Deno.test("estDate : seulement des dates calendaires valides", () => {
  assertEquals(estDate("2026-12-01"), true)
  assertEquals(estDate("2026-02-30"), false)
  assertEquals(estDate("2026-12-1"), false)
  assertEquals(estDate(null), false)
})

Deno.test("ajouterMois ramène au dernier jour du mois", () => {
  assertEquals(ajouterMois("2026-01-31", 1), "2026-02-28")
  assertEquals(ajouterMois("2028-01-31", 1), "2028-02-29")
  assertEquals(ajouterMois("2026-11-15", 2), "2027-01-15")
})

Deno.test("échéance suivante par jour, semaine et mois", () => {
  assertEquals(echeanceSuivante("2026-12-01", "day", 3), "2026-12-04")
  assertEquals(echeanceSuivante("2026-12-01", "week", 2), "2026-12-15")
  assertEquals(echeanceSuivante("2026-12-01", "month", 1), "2027-01-01")
})

Deno.test("échéance pas encore arrivée : rien à créer", () => {
  assertEquals(echeancesArrivees("2026-12-05", "week", 1, "2026-12-01"), {
    aCreer: null,
    prochaine: "2026-12-05",
  })
})

Deno.test("échéances manquées : une seule tâche, la plus récente", () => {
  assertEquals(echeancesArrivees("2026-11-10", "week", 1, "2026-12-01"), {
    aCreer: "2026-12-01",
    prochaine: "2026-12-08",
  })
})

Deno.test("lirePoints : 1 à 3, sinon null", () => {
  assertEquals(lirePoints('{"points": 2}'), 2)
  assertEquals(lirePoints('```json\n{"points": 3}\n```'), 3)
  assertEquals(lirePoints('{"points": 5}'), null)
  assertEquals(lirePoints("je ne sais pas"), null)
})

Deno.test("lireExplication : étapes non vides, tirets longs retirés", () => {
  const brut = JSON.stringify({
    etapes: ["Trouver le formulaire \u2014 en ligne", "", 4, "Envoyer"],
    explication: "Va sur le site.",
  })
  assertEquals(lireExplication(brut), {
    etapes: [
      { titre: "Trouver le formulaire, en ligne", fait: false },
      { titre: "Envoyer", fait: false },
    ],
    explication: "Va sur le site.",
  })
  assertEquals(lireExplication('{"etapes": [], "explication": "x"}'), null)
})

Deno.test("calendrier : jours nommés à partir d'aujourd'hui", () => {
  const lignes = calendrier("2026-12-02").split("\n")
  assertEquals(lignes[0], "mercredi 2026-12-02 (aujourd'hui)")
  assertEquals(lignes[1], "jeudi 2026-12-03 (demain)")
  assertEquals(lignes.length, 21)
})

Deno.test("lireAnalyse : champs vérifiés, dates passées et heures invalides écartées", () => {
  const ok = lireAnalyse(
    '{"titre": "Appeler le garage", "jour": "2026-12-03", "echeance": "2026-12-05", "heure": "9:00", "priorite": "haute", "points": 1, "precisions": ""}',
    "2026-12-02",
  )
  assertEquals(ok, {
    titre: "Appeler le garage", jour: "2026-12-03", echeance: null, heure: "09:00",
    priorite: "haute", points: 1, precisions: null,
  })
  const passe = lireAnalyse('{"titre": "A", "jour": "2026-12-01", "echeance": "2026-12-01", "heure": "25:00", "priorite": "x", "points": 5}', "2026-12-02")
  assertEquals(passe, { titre: "A", jour: null, echeance: null, heure: null, priorite: "normale", points: null, precisions: null })
  assertEquals(lireAnalyse('{"titre": ""}', "2026-12-02"), null)
  assertEquals(lireAnalyse("pas du json", "2026-12-02"), null)
})
