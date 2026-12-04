import { test } from 'node:test'
import assert from 'node:assert/strict'
import { changements, raisonEdition, saisieDe } from './edition.js'

const tache = {
  title: 'Appeler le garage', deadline: null, priority: 'normale', points: 2, notes: null,
  fixed: false, scheduled_date: '2026-12-04', remind_at: null,
}

test('rien de changé : aucun champ', () => {
  const s = saisieDe(tache)
  assert.deepEqual(changements(s, { ...s }), {})
})

test('seuls les champs changés partent', () => {
  const s = saisieDe(tache)
  assert.deepEqual(changements(s, { ...s, title: ' Appeler le garage Renault ', priority: 'haute' }), {
    title: 'Appeler le garage Renault', priority: 'haute',
  })
  assert.deepEqual(changements(s, { ...s, mode: 'fixe', jour: '2026-12-05' }), { fixe: true, jour: '2026-12-05' })
  assert.deepEqual(changements(s, { ...s, rappel: '2026-12-04T09:00' }), { rappel: '2026-12-04T09:00' })
})

test('retirer échéance, rappel et jour fixe', () => {
  const s = saisieDe({ ...tache, deadline: '2026-12-10', fixed: true, remind_at: new Date(2026, 11, 4, 9).toISOString() })
  assert.equal(s.rappel, '2026-12-04T09:00')
  assert.deepEqual(changements(s, { ...s, deadline: '', rappel: '', mode: 'auto' }), {
    deadline: null, rappel: null, fixe: false,
  })
})

test('raison qui bloque', () => {
  const s = saisieDe(tache)
  assert.equal(raisonEdition(s), null)
  assert.equal(raisonEdition({ ...s, title: '  ' }), "Écris ce qu'il faut faire.")
  assert.equal(raisonEdition({ ...s, mode: 'fixe', jour: '' }), 'Choisis le jour.')
})
