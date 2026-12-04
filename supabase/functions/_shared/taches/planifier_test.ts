// Tests de la planification des tâches. Exécution : deno test planifier_test.ts
// Le 1er décembre 2026 est un mardi : samedi 5 et dimanche 6.
import { assertEquals } from "jsr:@std/assert@1"
import { planifier, tachesEnRetard, type Capacite, type Tache } from "./planifier.ts"

const CAPACITE: Capacite = { semaine: 3, weekend: 5 }
const MARDI = "2026-12-01"
const NUIT = { aujourdhui: MARDI, journeeLancee: false }
const JOURNEE = { aujourdhui: MARDI, journeeLancee: true }

let n = 0
const tache = (champs: Partial<Tache> = {}): Tache => {
  n += 1
  return {
    id: `t${String(n).padStart(3, "0")}`,
    points: 1,
    priority: "normale",
    deadline: null,
    scheduled_date: null,
    status: "todo",
    done_on: null,
    postpone_count: 0,
    created_at: `2026-11-01T10:00:${String(n % 60).padStart(2, "0")}Z`,
    ...champs,
  }
}

const jours = (taches: Tache[], options = NUIT, capacite = CAPACITE) => {
  const p = planifier(taches, capacite, options)
  return taches.map((t) => p.get(t.id)?.scheduled_date ?? null)
}

Deno.test("remplit chaque jour jusqu'à sa capacité", () => {
  const taches = [1, 1, 1, 1, 2].map((points) => tache({ points }))
  assertEquals(jours(taches), [MARDI, MARDI, MARDI, "2026-12-02", "2026-12-02"])
})

Deno.test("une grosse tâche va le weekend", () => {
  const [grosse] = [tache({ points: 3 })]
  assertEquals(jours([grosse]), ["2026-12-05"])
})

Deno.test("une grosse tâche va en semaine si sa deadline tombe avant le weekend", () => {
  assertEquals(jours([tache({ points: 3, deadline: "2026-12-03" })]), [MARDI])
})

Deno.test("le weekend prend 5 points", () => {
  const taches = [tache({ points: 3 }), tache({ points: 3 }), tache({ points: 3 })]
  assertEquals(jours(taches), ["2026-12-05", "2026-12-06", "2026-12-12"])
})

Deno.test("une tâche sans estimation compte pour 2 points", () => {
  const taches = [tache({ points: null }), tache({ points: 2 })]
  assertEquals(jours(taches), [MARDI, "2026-12-02"])
})

Deno.test("deadline proche avant les tâches reportées", () => {
  const reportee = tache({ points: 3, postpone_count: 4 })
  const urgente = tache({ points: 3, deadline: "2026-12-02" })
  // urgente prend mardi ; reportee (grosse, sans deadline) part au weekend.
  assertEquals(jours([reportee, urgente]), ["2026-12-05", MARDI])
})

Deno.test("une tâche reportée passe avant une tâche neuve", () => {
  const neuve = tache({ points: 3, created_at: "2026-10-01T00:00:00Z" })
  const reportee = tache({ points: 3, postpone_count: 1 })
  assertEquals(jours([neuve, reportee]), ["2026-12-06", "2026-12-05"])
})

Deno.test("journée lancée : les tâches d'aujourd'hui restent, les nouvelles partent à demain", () => {
  const figee = tache({ points: 1, scheduled_date: MARDI })
  const nouvelle = tache({ points: 1 })
  const p = planifier([figee, nouvelle], CAPACITE, JOURNEE)
  assertEquals(p.has(figee.id), false)
  assertEquals(p.get(nouvelle.id)?.scheduled_date, "2026-12-02")
})

Deno.test("journée lancée : une deadline aujourd'hui place aujourd'hui, au-delà de la capacité", () => {
  const figees = [1, 1, 1].map(() => tache({ points: 1, scheduled_date: MARDI }))
  const urgente = tache({ points: 2, deadline: MARDI })
  const p = planifier([...figees, urgente], CAPACITE, JOURNEE)
  assertEquals(p.get(urgente.id), { scheduled_date: MARDI, depasse: true })
})

Deno.test("une tâche faite en avance compte toujours le jour où elle était prévue", () => {
  const faite = tache({ points: 2, status: "done", done_on: MARDI, scheduled_date: "2026-12-02" })
  const autres = [tache({ points: 2 }), tache({ points: 2 })]
  // Mardi libre pour la première ; mercredi n'a plus qu'1 point, la seconde va jeudi.
  assertEquals(jours([faite, ...autres]), [null, MARDI, "2026-12-03"])
})

Deno.test("deadline déjà passée : le plus tôt possible, signalée", () => {
  const retard = tache({ points: 1, deadline: "2026-11-28" })
  const p = planifier([retard], CAPACITE, JOURNEE)
  assertEquals(p.get(retard.id), { scheduled_date: MARDI, depasse: true })
})

Deno.test("plus de place avant la deadline : jour le moins chargé, signalée", () => {
  const pleines = [2, 2].map(() => tache({ points: 2, deadline: MARDI }))
  const tard = tache({ points: 2, deadline: "2026-12-02", created_at: "2026-11-30T00:00:00Z" })
  const p = planifier([...pleines, tard], CAPACITE, NUIT)
  // mardi : 2 + 2 (dépasse), mercredi libre pour tard.
  assertEquals(p.get(pleines[1].id)?.depasse, true)
  assertEquals(p.get(tard.id), { scheduled_date: "2026-12-02", depasse: false })
})

Deno.test("une tâche plus grosse que la capacité tient sur un jour vide", () => {
  const p = planifier([tache({ points: 3 })], { semaine: 2, weekend: 2 }, NUIT)
  assertEquals([...p.values()][0], { scheduled_date: "2026-12-05", depasse: false })
})

Deno.test("tâches en retard : à faire et prévues avant aujourd'hui", () => {
  const retard = tache({ scheduled_date: "2026-11-30" })
  const faite = tache({ scheduled_date: "2026-11-30", status: "done", done_on: "2026-11-30" })
  const ok = tache({ scheduled_date: MARDI })
  assertEquals(tachesEnRetard([retard, faite, ok], MARDI), [retard.id])
})

Deno.test("priorité haute avant normale, normale avant basse", () => {
  const basse = tache({ priority: "basse", points: 2 })
  const normale = tache({ points: 2 })
  const haute = tache({ priority: "haute", points: 2 })
  // Mardi : 3 points. La haute passe d'abord, la normale déborde à mercredi, la basse aussi.
  assertEquals(jours([basse, normale, haute]), ["2026-12-03", "2026-12-02", MARDI])
})

Deno.test("une deadline proche passe avant une priorité haute", () => {
  const urgente = tache({ points: 3, deadline: MARDI })
  const haute = tache({ priority: "haute" })
  assertEquals(jours([haute, urgente]), ["2026-12-02", MARDI])
})

Deno.test("la priorité passe avant les reports", () => {
  const reportee = tache({ points: 3, postpone_count: 4 })
  const haute = tache({ priority: "haute", points: 3 })
  // Deux grosses tâches : le weekend, samedi 5 points puis dimanche.
  assertEquals(jours([reportee, haute]), ["2026-12-06", "2026-12-05"])
})

Deno.test("tâche glissée : en premier sur son jour, les autres se décalent", () => {
  const a = tache({ scheduled_date: "2026-12-02" })
  const b = tache({ scheduled_date: "2026-12-02", points: 2 })
  const glissee = tache({ scheduled_date: "2026-12-04", points: 2 })
  const p = planifier([a, b, glissee], CAPACITE, {
    ...JOURNEE,
    epinglee: { id: glissee.id, jour: "2026-12-02" },
  })
  assertEquals(p.get(glissee.id), { scheduled_date: "2026-12-02", depasse: false })
  assertEquals(p.get(a.id)?.scheduled_date, "2026-12-02")
  assertEquals(p.get(b.id)?.scheduled_date, "2026-12-03")
})

Deno.test("tâche glissée sur aujourd'hui une fois la journée lancée", () => {
  const figee = tache({ scheduled_date: MARDI, points: 2 })
  const glissee = tache({ scheduled_date: "2026-12-03", points: 2 })
  const p = planifier([figee, glissee], CAPACITE, { ...JOURNEE, epinglee: { id: glissee.id, jour: MARDI } })
  // Les tâches d'aujourd'hui ne bougent pas : la journée déborde, signalée.
  assertEquals(p.get(glissee.id), { scheduled_date: MARDI, depasse: true })
  assertEquals(p.has(figee.id), false)
})

Deno.test("tâche glissée hors d'aujourd'hui : elle libère sa place", () => {
  const glissee = tache({ scheduled_date: MARDI, points: 3 })
  const nouvelle = tache({ points: 3, deadline: MARDI })
  const p = planifier([glissee, nouvelle], CAPACITE, {
    ...JOURNEE,
    epinglee: { id: glissee.id, jour: "2026-12-05" },
  })
  assertEquals(p.get(glissee.id)?.scheduled_date, "2026-12-05")
  assertEquals(p.get(nouvelle.id), { scheduled_date: MARDI, depasse: false })
})

Deno.test("jour fixe : la tâche ne bouge pas et prend sa place ce jour-là", () => {
  const fixee = tache({ scheduled_date: "2026-12-02", points: 3, fixed: true })
  const autre = tache({ points: 1 })
  const p = planifier([fixee, autre], CAPACITE, NUIT)
  assertEquals(p.has(fixee.id), false)
  // Mardi a la place ; mercredi est plein avec la tâche fixée.
  assertEquals(p.get(autre.id)?.scheduled_date, MARDI)
  const deux = [tache({ points: 2 }), tache({ points: 2 })]
  const q = planifier([fixee, ...deux], CAPACITE, NUIT)
  assertEquals(deux.map((t) => q.get(t.id)?.scheduled_date), [MARDI, "2026-12-03"])
})

Deno.test("jour fixe passé : la tâche redevient automatique", () => {
  const passee = tache({ scheduled_date: "2026-11-30", fixed: true })
  const p = planifier([passee], CAPACITE, NUIT)
  assertEquals(p.get(passee.id)?.scheduled_date, MARDI)
})

Deno.test("plusieurs tâches posées sur un jour souple, dans l'ordre donné", () => {
  const a = tache({ points: 2 })
  const b = tache({ points: 2 })
  const autre = tache({ points: 1 })
  const p = planifier([a, b, autre], CAPACITE, {
    ...JOURNEE,
    epinglee: [{ id: a.id, jour: "2026-12-03" }, { id: b.id, jour: "2026-12-03" }],
  })
  assertEquals(p.get(a.id), { scheduled_date: "2026-12-03", depasse: false })
  // Le jour est plein après a : b y va quand même, signalée.
  assertEquals(p.get(b.id), { scheduled_date: "2026-12-03", depasse: true })
  assertEquals(p.get(autre.id)?.scheduled_date, "2026-12-02")
})
