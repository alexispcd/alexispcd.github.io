// Tests des récurrences et de la lecture des réponses de l'IA. Exécution : deno test recurrences_test.ts
import { assertEquals } from "jsr:@std/assert@1"
import { calendrier, lireCommande, lireExplication, lirePoints, poseDe, type TacheDite } from "./ia.ts"
import { instantParis } from "./rappels.ts"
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

Deno.test("calendrier : jours nommés à partir d'aujourd'hui, sur deux mois", () => {
  const lignes = calendrier("2026-12-02").split("\n")
  assertEquals(lignes[0], "mercredi 2026-12-02 (aujourd'hui)")
  assertEquals(lignes[1], "jeudi 2026-12-03 (demain)")
  assertEquals(lignes.length, 62)
})

const AUJ = "2026-12-02"

Deno.test("lireCommande : plusieurs tâches, champs vérifiés", () => {
  const c = lireCommande(JSON.stringify({
    intention: "ajouter",
    taches: [
      { titre: "Appeler le garage", jour: "2026-12-03", jour_souple: true, echeance: "2026-12-05", heure: "9:00", rappel_jour: "2026-12-02", priorite: "haute", points: 1, precisions: "" },
      { titre: "A", jour: "2026-12-01", echeance: "2026-12-01", heure: "25:00", priorite: "x", points: 5 },
      { titre: "" },
    ],
  }), AUJ, 0)
  assertEquals(c, {
    intention: "ajouter",
    taches: [
      {
        titre: "Appeler le garage", jour: "2026-12-03", jourSouple: true, echeance: "2026-12-05", heure: "09:00",
        rappelJour: "2026-12-02", priorite: "haute", points: 1, precisions: null, recurrence: null,
      },
      {
        titre: "A", jour: null, jourSouple: false, echeance: null, heure: null, rappelJour: null,
        priorite: "normale", points: null, precisions: null, recurrence: null,
      },
    ],
  })
})

Deno.test("lireCommande : récurrence, sans jour propre", () => {
  const c = lireCommande('{"intention": "ajouter", "taches": [{"titre": "Sortir les poubelles", "jour": "2026-12-07", "recurrence": {"unite": "week", "nombre": 1, "debut": "2026-12-07"}}]}', AUJ, 0)
  assertEquals(c?.intention === "ajouter" && c.taches[0].recurrence, { unite: "week", nombre: 1, debut: "2026-12-07" })
  assertEquals(c?.intention === "ajouter" && c.taches[0].jour, null)
  const mauvaise = lireCommande('{"intention": "ajouter", "taches": [{"titre": "X", "recurrence": {"unite": "an", "nombre": 1, "debut": "2026-12-07"}}]}', AUJ, 0)
  assertEquals(mauvaise?.intention === "ajouter" && mauvaise.taches[0].recurrence, null)
})

Deno.test("lireCommande : cibles dans la liste, jour obligatoire pour déplacer", () => {
  assertEquals(lireCommande('{"intention": "terminer", "cibles": [2, 2, 9, 0, "1"]}', AUJ, 3), { intention: "terminer", cibles: [2] })
  assertEquals(lireCommande('{"intention": "supprimer", "cibles": []}', AUJ, 3), { intention: "supprimer", cibles: [] })
  assertEquals(lireCommande('{"intention": "deplacer", "cibles": [1], "jour": "2026-12-07"}', AUJ, 3), { intention: "deplacer", cibles: [1], jour: "2026-12-07" })
  assertEquals(lireCommande('{"intention": "deplacer", "cibles": [1], "jour": "2026-11-07"}', AUJ, 3), null)
  assertEquals(lireCommande('{"intention": "lister"}', AUJ, 3), { intention: "lister", jour: AUJ })
  assertEquals(lireCommande('{"intention": "ajouter", "taches": []}', AUJ, 3), null)
  assertEquals(lireCommande("pas du json", AUJ, 3), null)
})

const dite = (champs: Partial<TacheDite> = {}): TacheDite => ({
  titre: "T", jour: null, jourSouple: false, echeance: null, heure: null, rappelJour: null,
  priorite: "normale", points: null, precisions: null, recurrence: null, ...champs,
})
const MATIN = new Date("2026-12-02T07:00:00Z") // 8h à Paris
const ctx = (champs = {}) => ({ aujourdhui: AUJ, jourChamp: null, fixe: false, maintenant: MATIN, ...champs })

Deno.test("poseDe : jour dit fixé, souple seulement posé", () => {
  assertEquals(poseDe(dite({ jour: "2026-12-04" }), ctx(), instantParis).fixed, true)
  const souple = poseDe(dite({ jour: "2026-12-04", jourSouple: true, echeance: "2026-12-06" }), ctx(), instantParis)
  assertEquals([souple.scheduled_date, souple.fixed, souple.epinglee, souple.deadline], ["2026-12-04", false, "2026-12-04", "2026-12-06"])
})

Deno.test("poseDe : jour du champ, heure seule, rien", () => {
  const champ = poseDe(dite(), ctx({ jourChamp: "2026-12-05" }), instantParis)
  assertEquals([champ.scheduled_date, champ.fixed, champ.epinglee], ["2026-12-05", false, "2026-12-05"])
  assertEquals(poseDe(dite(), ctx({ jourChamp: "2026-12-05", fixe: true }), instantParis).fixed, true)
  const heure = poseDe(dite({ heure: "14:30" }), ctx(), instantParis)
  assertEquals([heure.scheduled_date, heure.fixed, heure.remind_at], [AUJ, true, "2026-12-02T13:30:00.000Z"])
  const rien = poseDe(dite(), ctx(), instantParis)
  assertEquals([rien.scheduled_date, rien.fixed, rien.epinglee, rien.remind_at], [null, false, null, null])
})

Deno.test("poseDe : rappel un autre jour, 9h sans heure, rien s'il est passé", () => {
  const veille = poseDe(dite({ jour: "2026-12-04", rappelJour: "2026-12-03", heure: "18:00" }), ctx(), instantParis)
  assertEquals([veille.scheduled_date, veille.remind_at], ["2026-12-04", "2026-12-03T17:00:00.000Z"])
  assertEquals(poseDe(dite({ rappelJour: "2026-12-03" }), ctx(), instantParis).remind_at, "2026-12-03T08:00:00.000Z")
  assertEquals(poseDe(dite({ heure: "07:00" }), ctx(), instantParis).remind_at, null)
})

Deno.test("poseDe : récurrence, première échéance et suivante", () => {
  const r = poseDe(dite({ recurrence: { unite: "week", nombre: 2, debut: "2026-12-07" } }), ctx(), instantParis)
  assertEquals([r.scheduled_date, r.deadline, r.prochaine, r.remind_at], [null, "2026-12-07", "2026-12-21", null])
})
