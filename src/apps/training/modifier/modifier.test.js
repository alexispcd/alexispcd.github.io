// Tests de Modifier le plan (node:test, sans dépendance).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  brouillonDuPlan, fusionner, lignesModifier, modificationsDe, phraseMontre, phraseRegeneration, phraseSuppression, plageDe,
} from './modifier.js'

// Pr 10k tel qu'en base (13 décembre 2026).
const PLAN = {
  race_name: 'Pr 10k',
  race_date: '2026-12-20',
  start_date: '2026-10-05',
  race_distance_m: 10000,
  race_elevation_m: null,
  goal_time_sec: 2640,
  source: 'coros',
  notes: null,
  fitness_snapshot: {
    source: 'coros', vo2max: 58, vma_kmh: 16.6,
    predictions: { half: '1:39:11', ten_k: '44:12', five_k: '21:20', marathon: '3:30:48' },
  },
}

test('brouillon du plan : aucune modification au départ', () => {
  const b = brouillonDuPlan(PLAN)
  assert.equal(b.distancePreset, 10000)
  assert.equal(b.vmaKmh, '16,6')
  assert.equal(b.objectif, 'autre')
  assert.equal(b.goalSec, 2640)
  assert.deepEqual(modificationsDe(b, b), {})
})

test('distance hors liste : Autre distance en km', () => {
  const b = brouillonDuPlan({ ...PLAN, race_distance_m: 15500, race_elevation_m: 320 })
  assert.equal(b.distancePreset, 'autre')
  assert.equal(b.distanceAutreKm, '15,5')
  assert.equal(b.elevationM, '320')
})

test('changements : seuls les champs changés partent', () => {
  const b = brouillonDuPlan(PLAN)
  assert.deepEqual(modificationsDe(b, { ...b, name: '10 km de Noël ' }), { race_name: '10 km de Noël' })
  assert.deepEqual(modificationsDe(b, { ...b, goalSec: 2592 }), { goal_time_sec: 2592 })
  assert.deepEqual(modificationsDe(b, { ...b, elevationM: '45' }), { race_elevation_m: 45 })
  assert.deepEqual(modificationsDe(b, { ...b, notes: '  genou  ' }), { notes: 'genou' })
})

test('source seule : pas de forme renvoyée, donc pas de régénération', () => {
  const b = brouillonDuPlan(PLAN)
  const m = modificationsDe(b, { ...b, source: null })
  assert.deepEqual(m, { source: null })
  assert.equal(plageDe(PLAN, m, '2026-12-13'), null)
})

test('forme réimportée : forme complète renvoyée', () => {
  const b = brouillonDuPlan(PLAN)
  const m = modificationsDe(b, { ...b, vo2max: '59' })
  assert.equal(m.fitness_snapshot.vo2max, 59)
  assert.equal(m.fitness_snapshot.source, 'coros')
})

test('objectif vidé par un changement de source : objectif gardé', () => {
  const b = brouillonDuPlan(PLAN)
  assert.deepEqual(modificationsDe(b, { ...b, objectif: null }), {})
})

test('fusion : seuls les champs de l\'écran sont repris', () => {
  const b = brouillonDuPlan(PLAN)
  const edition = { ...b, source: null, objectif: null, vmaKmh: '17' }
  const suite = fusionner(b, edition, 'forme')
  assert.equal(suite.vmaKmh, '17')
  assert.equal(suite.objectif, 'autre')
})

test('lignes : ancienne valeur sous une ligne changée', () => {
  const b = brouillonDuPlan(PLAN)
  const lignes = lignesModifier(b, { ...b, goalSec: 2592 })
  const objectif = lignes.find((l) => l.cle === 'objectif')
  assert.equal(objectif.valeur, '43:12')
  assert.equal(objectif.avant, '44:00')
  assert.equal(lignes.find((l) => l.cle === 'date').avant, null)
  assert.equal(lignes.find((l) => l.cle === 'denivele').valeur, 'Aucun')
  assert.equal(lignes.find((l) => l.cle === 'forme').valeur, 'VMA 16,6 ; VO2max 58')
})

test('phrase : semaines régénérées et séances sur la montre', () => {
  assert.equal(phraseRegeneration(null), null)
  assert.equal(
    phraseRegeneration(plageDe(PLAN, { goal_time_sec: 2592 }, '2026-12-13'), 1),
    'La semaine 11 sera régénérée avec ce changement. 1 séance déjà envoyée reste sur ta montre.',
  )
  assert.equal(
    phraseRegeneration(plageDe(PLAN, { goal_time_sec: 2592 }, '2026-10-21'), 2),
    'Les semaines 4 à 11 seront régénérées avec ce changement. 2 séances déjà envoyées restent sur ta montre.',
  )
  assert.equal(
    phraseRegeneration(plageDe(PLAN, { notes: 'x' }, '2026-12-16')),
    'Le changement s\'applique sans régénérer de semaine.',
  )
})

test('phrases de la montre et de la suppression', () => {
  assert.equal(phraseMontre(0), '')
  assert.equal(phraseMontre(1), ' 1 séance déjà envoyée reste sur ta montre.')
  assert.equal(phraseMontre(2), ' 2 séances déjà envoyées restent sur ta montre.')
  assert.equal(phraseSuppression('Pr 10k', 33), 'Pr 10k et ses 33 séances seront supprimés, séances faites comprises.')
  assert.equal(phraseSuppression('Pr 10k', 1), 'Pr 10k et sa séance seront supprimés.')
})
