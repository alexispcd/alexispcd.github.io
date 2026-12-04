import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  ajouterJours, dateCourte, deplacerLocal, formatEcheance, libelleRecurrence, nomJour,
  resumeTache, sectionsParJour, sousLigne,
} from './jours.js'

// Le 1er décembre 2026 est un mardi.
const MARDI = '2026-12-01'

let n = 0
const tache = (champs = {}) => {
  n += 1
  return {
    id: `t${n}`,
    title: `Tâche ${n}`,
    points: 1,
    priority: 'normale',
    deadline: null,
    scheduled_date: MARDI,
    status: 'todo',
    done_on: null,
    steps: [],
    created_at: `2026-11-01T10:00:${String(n).padStart(2, '0')}Z`,
    ...champs,
  }
}

test('dates courtes et noms de jour', () => {
  assert.equal(ajouterJours('2026-12-31', 1), '2027-01-01')
  assert.equal(dateCourte('2026-12-03'), '3 déc')
  assert.equal(nomJour(MARDI, MARDI), "Aujourd'hui")
  assert.equal(nomJour('2026-12-02', MARDI), 'Demain')
  assert.equal(nomJour('2026-12-03', MARDI), 'Jeudi')
  assert.equal(formatEcheance('2026-12-04'), '04/12')
})

test('sept jours au moins, vides compris', () => {
  const sections = sectionsParJour([], MARDI)
  assert.equal(sections.length, 7)
  assert.equal(sections[0].nom, "Aujourd'hui")
  assert.equal(sections[6].jour, '2026-12-07')
})

test('au-delà de 7 jours, seulement les jours qui ont une tâche', () => {
  const sections = sectionsParJour([tache({ scheduled_date: '2026-12-20' })], MARDI)
  assert.equal(sections.length, 8)
  assert.equal(sections.at(-1).jour, '2026-12-20')
})

test('en retard ou pas placée : aujourd\'hui', () => {
  const retard = tache({ scheduled_date: '2026-11-29' })
  const sansJour = tache({ scheduled_date: null })
  const [aujourdhui] = sectionsParJour([retard, sansJour], MARDI)
  assert.deepEqual(aujourdhui.taches.map((t) => t.id), [retard.id, sansJour.id])
})

test('ordre par position, cochée ou non ; faites avant aujourd\'hui ignorées', () => {
  const faite = tache({ status: 'done', done_on: MARDI, position: 1 })
  const normale = tache({ position: 3 })
  const haute = tache({ priority: 'haute', position: 2 })
  const ancienne = tache({ status: 'done', scheduled_date: '2026-11-30', done_on: '2026-11-30' })
  const [aujourdhui] = sectionsParJour([normale, haute, faite, ancienne], MARDI)
  assert.deepEqual(aujourdhui.taches.map((t) => t.id), [faite.id, haute.id, normale.id])
})

test('faite en avance : reste sur son jour prévu', () => {
  const avance = tache({ status: 'done', scheduled_date: '2026-12-03', done_on: MARDI })
  const sections = sectionsParJour([avance], MARDI)
  assert.equal(sections.find((s) => s.jour === '2026-12-03').taches.length, 1)
})

test('sous-ligne : rappel et échéance', () => {
  assert.equal(sousLigne(tache({ deadline: '2026-12-04' })), 'Avant le 04/12')
  assert.equal(sousLigne(tache({ deadline: '2026-12-04', remind_at: new Date(2026, 11, 3, 9, 30).toISOString() })), 'Rappel à 9h30 · Avant le 04/12')
  assert.equal(sousLigne(tache({ status: 'done', remind_at: new Date(2026, 11, 3, 9, 30).toISOString() })), null)
  assert.equal(sousLigne(tache()), null)
})

test('déplacement local : en dernier, ou devant une tâche', () => {
  const a = tache({ position: 1 })
  const b = tache({ position: 2 })
  const c = tache({ scheduled_date: '2026-12-05', position: 7 })
  const [, , versC] = deplacerLocal([a, b, c], c.id, MARDI, null, MARDI)
  assert.equal(versC.scheduled_date, MARDI)
  assert.equal(versC.position, 3)
  const enTete = deplacerLocal([a, b, c], c.id, MARDI, a.id, MARDI)
  assert.deepEqual(sectionsParJour(enTete, MARDI)[0].taches.map((t) => t.id), [c.id, a.id, b.id])
  const milieu = deplacerLocal([a, b], b.id, MARDI, a.id, MARDI)
  assert.deepEqual(sectionsParJour(milieu, MARDI)[0].taches.map((t) => t.id), [b.id, a.id])
})

test('libellés de récurrence', () => {
  assert.equal(libelleRecurrence('day', 1), 'Tous les jours')
  assert.equal(libelleRecurrence('week', 2), 'Toutes les 2 semaines')
  assert.equal(libelleRecurrence('month', 1), 'Tous les mois')
  assert.equal(libelleRecurrence('month', 3), 'Tous les 3 mois')
})

test('résumé de la feuille d\'actions', () => {
  assert.equal(resumeTache(tache({ points: 2 }), MARDI), "Aujourd'hui · 2 points")
  assert.equal(resumeTache(tache({ scheduled_date: '2026-11-28' }), MARDI), "Aujourd'hui · 1 point")
  assert.equal(resumeTache(tache({ scheduled_date: '2026-12-02', fixed: true }), MARDI), 'Demain, jour fixe · 1 point')
  assert.equal(
    resumeTache(tache({ scheduled_date: '2026-12-10', deadline: '2026-12-11', priority: 'haute', points: null }), MARDI),
    'Jeudi 10 déc · Avant le 11/12 · 2 points · Priorité haute',
  )
  assert.equal(resumeTache(tache({ status: 'done', done_on: MARDI }), MARDI), 'Faite · 1 point')
})
