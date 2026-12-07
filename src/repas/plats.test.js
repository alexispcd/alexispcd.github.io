import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  anciennete, corrigerLots, dernieresFois, ilYa, majuscule, nomPris, normaliser, parts,
  platsArchives, platsVisibles, stockParPlat,
} from './plats.js'

const plats = [
  { id: 'a', name: 'Chili sin carne', archived: false },
  { id: 'b', name: 'Œufs cocotte', archived: false },
  { id: 'c', name: 'Lasagnes', archived: false },
  { id: 'd', name: 'Pizza maison', archived: true },
]

test('normaliser et majuscule', () => {
  assert.equal(normaliser('  Œufs  Cocotte '), 'oeufs cocotte')
  assert.equal(normaliser('Crème brûlée'), 'creme brulee')
  assert.equal(majuscule(' lasagnes '), 'Lasagnes')
  assert.equal(majuscule(''), '')
})

test('stockParPlat et dernieresFois', () => {
  assert.deepEqual(stockParPlat([{ dish_id: 'a', portions: 2 }, { dish_id: 'a', portions: 1 }, { dish_id: 'c', portions: 3 }]), { a: 3, c: 3 })
  const p = [
    { dish_id: 'a', day: '2026-11-20' }, { dish_id: 'a', day: '2026-12-01' },
    { dish_id: 'c', day: '2026-12-07' }, { dish_id: 'c', day: '2026-12-09' },
  ]
  assert.deepEqual(dernieresFois(p, '2026-12-07'), { a: '2026-12-01' })
})

test('ilYa', () => {
  assert.equal(ilYa(null, '2026-12-07'), 'Jamais fait')
  assert.equal(ilYa('2026-12-03', '2026-12-07'), 'cette semaine')
  assert.equal(ilYa('2026-11-16', '2026-12-07'), 'il y a 3 sem.')
})

test('platsVisibles : jamais faits en tête, puis du plus ancien, recherche sans accents', () => {
  const dernieres = { a: '2026-12-01', c: '2026-10-01' }
  assert.deepEqual(platsVisibles(plats, { dernieres }).map((p) => p.id), ['b', 'c', 'a'])
  assert.deepEqual(platsVisibles(plats, { recherche: 'oeuf' }).map((p) => p.id), ['b'])
  assert.deepEqual(platsVisibles(plats, { congelateurSeul: true, stock: { c: 2, d: 1 } }).map((p) => p.id), ['c'])
})

test('platsArchives et nomPris', () => {
  assert.deepEqual(platsArchives(plats).map((p) => p.id), ['d'])
  assert.deepEqual(platsArchives(plats, 'chili'), [])
  assert.equal(nomPris(plats, 'pizza  MAISON'), true)
  assert.equal(nomPris(plats, 'Lasagnes', 'c'), false)
  assert.equal(nomPris(plats, '  '), false)
})

test('anciennete', () => {
  assert.equal(anciennete([], '2026-12-07'), null)
  assert.deepEqual(anciennete([{ frozen_on: '2026-12-04' }], '2026-12-07'), { texte: 'Congelé depuis 3 j', ancien: false })
  assert.deepEqual(anciennete([{ frozen_on: '2026-12-01' }, { frozen_on: '2026-11-09' }], '2026-12-07'), { texte: 'Congelé depuis 4 sem.', ancien: false })
  assert.deepEqual(anciennete([{ frozen_on: '2026-08-01' }], '2026-12-07'), { texte: 'Congelé depuis 4 mois', ancien: true })
})

test('corrigerLots : ajout d’un lot, retrait des plus anciens', () => {
  const lots = [
    { id: 'n', frozen_on: '2026-12-01', portions: 3 },
    { id: 'v', frozen_on: '2026-11-01', portions: 1 },
  ]
  assert.deepEqual(corrigerLots(lots, 6), { ajout: { portions: 2 }, modifs: [], suppressions: [] })
  assert.deepEqual(corrigerLots(lots, 2), { ajout: null, modifs: [{ id: 'n', portions: 2 }], suppressions: ['v'] })
  assert.deepEqual(corrigerLots(lots, 0), { ajout: null, modifs: [], suppressions: ['v', 'n'] })
  assert.deepEqual(corrigerLots(lots, 4), { ajout: null, modifs: [], suppressions: [] })
})

test('parts', () => {
  assert.equal(parts(1), '1 part')
  assert.equal(parts(3), '3 parts')
})
