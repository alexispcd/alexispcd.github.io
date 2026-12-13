import { test } from 'node:test'
import assert from 'node:assert/strict'
import { lignePlan } from './historiquePlans.js'
import { formatGoalTime, raceDistanceLabel } from './constants.js'
import { formatShortDayAnnee } from '../../lib/dates.js'

const f = { raceDistanceLabel, formatShortDayAnnee, formatGoalTime }

test('lignePlan : plan terminé avec son temps (Auray Vannes)', () => {
  const l = lignePlan({
    status: 'completed', race_distance_m: 21097, race_date: '2026-09-13',
    week_count: 9, done_count: 19, session_count: 27, race_time_sec: 6324, goal_time_sec: 5880,
  }, f)
  assert.deepEqual(l, {
    termine: true, etat: 'Terminé', course: 'Semi · dim 13 sept 2026',
    suivi: '9 semaines · 19 séances faites sur 27', temps: '1:45:24', objectif: '1:38:00',
  })
})

test('lignePlan : plan archivé, objectif seul', () => {
  const l = lignePlan({
    status: 'archived', race_distance_m: 10000, race_date: '2026-12-20',
    week_count: 1, done_count: 1, session_count: 3, race_time_sec: null, goal_time_sec: 2640,
  }, f)
  assert.equal(l.etat, 'Archivé')
  assert.equal(l.suivi, '1 semaine · 1 séance faite sur 3')
  assert.equal(l.temps, null)
  assert.equal(l.objectif, '44:00')
})
