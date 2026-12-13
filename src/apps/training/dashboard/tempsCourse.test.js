// Tests de Saisir mon temps (node:test, sans dépendance).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chercherDansSource, courseCourue, sousTitreTemps, tempsPropose } from './tempsCourse.js'

const AURAY = {
  race_name: 'Auray Vannes', race_date: '2026-09-13', race_distance_m: 21097,
  goal_time_sec: 5880, race_time_sec: null, source: 'coros',
}

test('sous-titre', () => {
  assert.equal(sousTitreTemps(AURAY), 'Auray Vannes · semi du dim 13 sept 2026')
  assert.equal(sousTitreTemps({ ...AURAY, race_name: 'Pr 10k', race_distance_m: 10000, race_date: '2026-12-20' }), 'Pr 10k · 10 km du dim 20 déc 2026')
})

test('course courue, jour de course compris', () => {
  assert.equal(courseCourue(AURAY, '2026-09-13'), true)
  assert.equal(courseCourue(AURAY, '2026-09-12'), false)
})

test('recherche seulement sans temps saisi et avec une source', () => {
  assert.equal(chercherDansSource(AURAY, '2026-12-13'), true)
  assert.equal(chercherDansSource({ ...AURAY, race_time_sec: 6324 }, '2026-12-13'), false)
  assert.equal(chercherDansSource({ ...AURAY, source: null }, '2026-12-13'), false)
})

test('temps proposé : saisi, puis source, puis objectif', () => {
  assert.deepEqual(tempsPropose({ ...AURAY, race_time_sec: 6324 }), { secondes: 6324, legende: 'Ton temps enregistré.' })
  assert.deepEqual(
    tempsPropose(AURAY, [{ date: '2026-09-13', distance_m: 21300, duration_sec: 6324 }]),
    { secondes: 6324, legende: 'Repris de Coros, activité du dim 13 sept.' },
  )
  assert.deepEqual(tempsPropose(AURAY, []), { secondes: 5880, legende: 'Ton objectif, à ajuster.' })
  assert.deepEqual(tempsPropose({ ...AURAY, goal_time_sec: null, race_distance_m: 10000 }), { secondes: 3000, legende: null })
})
