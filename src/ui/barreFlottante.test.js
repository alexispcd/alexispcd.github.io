import { test } from 'node:test'
import assert from 'node:assert/strict'
import { placementBarre, rayonEcran } from './barreFlottante.js'

test('rayonEcran : table des iPhone, portrait comme paysage, 55 par défaut', () => {
  assert.equal(rayonEcran(393, 852), 55)
  assert.equal(rayonEcran(852, 393), 55)
  assert.equal(rayonEcran(402, 874), 62)
  assert.equal(rayonEcran(1000, 700), 55)
})

test('placementBarre : concentrique bord à bord', () => {
  assert.deepEqual(placementBarre({ bordABord: true, rayon: 55 }), { cote: 25, bas: 25, concentrique: true })
  assert.deepEqual(placementBarre({ bordABord: true, rayon: 62 }), { cote: 32, bas: 32, concentrique: true })
})

test('placementBarre : 16 px hors bord à bord ou écran trop peu arrondi', () => {
  assert.deepEqual(placementBarre({ bordABord: false, rayon: 55 }), { cote: 16, bas: null, concentrique: false })
  assert.deepEqual(placementBarre({ bordABord: true, rayon: 30 }), { cote: 16, bas: null, concentrique: false })
})
