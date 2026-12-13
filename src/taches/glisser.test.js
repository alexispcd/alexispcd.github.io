import { test } from 'node:test'
import assert from 'node:assert/strict'
import { depotFinal, idJour, jourDe, lacher, ordreDe, placeDe, placer, survoler } from './glisser.js'

const ordre = { '2026-12-14': ['a', 'b', 'c'], '2026-12-15': ['d'], '2026-12-16': [] }

test('ordreDe : ids des tâches par jour', () => {
  assert.deepEqual(ordreDe([{ jour: 'j1', taches: [{ id: 'x' }, { id: 'y' }] }, { jour: 'j2', taches: [] }]), { j1: ['x', 'y'], j2: [] })
})

test('jourDe : tâche, carte de jour, inconnue', () => {
  assert.equal(jourDe(ordre, 'b'), '2026-12-14')
  assert.equal(jourDe(ordre, idJour('2026-12-16')), '2026-12-16')
  assert.equal(jourDe(ordre, idJour('2026-12-30')), null)
  assert.equal(jourDe(ordre, 'z'), null)
})

test('placer : retirée de son jour, index borné', () => {
  assert.deepEqual(placer(ordre, 'a', '2026-12-15', 9), { '2026-12-14': ['b', 'c'], '2026-12-15': ['d', 'a'], '2026-12-16': [] })
  assert.deepEqual(placer(ordre, 'c', '2026-12-14', 0)['2026-12-14'], ['c', 'a', 'b'])
})

test('survoler : autre jour, devant ou derrière la cible, ou en dernier sur la carte', () => {
  assert.deepEqual(survoler(ordre, 'a', 'd')['2026-12-15'], ['a', 'd'])
  assert.deepEqual(survoler(ordre, 'a', 'd', true)['2026-12-15'], ['d', 'a'])
  assert.deepEqual(survoler(ordre, 'a', idJour('2026-12-16'))['2026-12-16'], ['a'])
  assert.equal(survoler(ordre, 'a', 'b'), ordre)
  assert.equal(survoler(ordre, 'a', 'z'), ordre)
})

test('lacher : prend la place de la cible dans son jour', () => {
  assert.deepEqual(lacher(ordre, 'a', 'c')['2026-12-14'], ['b', 'c', 'a'])
  assert.deepEqual(lacher(ordre, 'c', 'a')['2026-12-14'], ['c', 'a', 'b'])
  assert.equal(lacher(ordre, 'a', 'a'), ordre)
  assert.equal(lacher(ordre, 'a', 'd'), ordre)
  assert.equal(lacher(ordre, 'a', idJour('2026-12-14')), ordre)
})

test('placeDe et depotFinal', () => {
  assert.deepEqual(placeDe(ordre, 'b'), { jour: '2026-12-14', avant: 'c' })
  assert.deepEqual(placeDe(ordre, 'd'), { jour: '2026-12-15', avant: null })
  assert.equal(placeDe(ordre, 'z'), null)
  const depart = { jour: '2026-12-14', avant: 'c' }
  assert.equal(depotFinal(depart, { jour: '2026-12-14', avant: 'c' }), null)
  assert.deepEqual(depotFinal(depart, { jour: '2026-12-15', avant: null }), { jour: '2026-12-15', avant: null })
  assert.equal(depotFinal(depart, null), null)
})
