// Tests des données passées d'une page à la suivante (node:test).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DELAI_PASSAGE_MS, cles, deposer, deposerPlan, reprendre, viderPassages } from './passage.js'

test('une valeur déposée se reprend une seule fois', () => {
  viderPassages()
  deposer('a', { x: 1 }, 1000)
  assert.deepEqual(reprendre('a', 1500), { x: 1 })
  assert.equal(reprendre('a', 1500), null)
})

test('un dépôt trop ancien est ignoré et retiré', () => {
  viderPassages()
  deposer('a', 1, 1000)
  assert.equal(reprendre('a', 1000 + DELAI_PASSAGE_MS + 1), null)
  assert.equal(reprendre('a', 1000), null)
})

test('rien n\'est déposé pour une valeur absente', () => {
  viderPassages()
  deposer('a', null, 1000)
  deposer('b', undefined, 1000)
  assert.equal(reprendre('a', 1000), null)
  assert.equal(reprendre('b', 1000), null)
})

test('deposerPlan : son adresse, et /training seulement pour un plan en cours', () => {
  viderPassages()
  deposerPlan({ id: 'p1', status: 'active' }, 1000)
  assert.equal(reprendre(cles.plan('p1'), 1000).id, 'p1')
  assert.equal(reprendre(cles.planCourant, 1000).id, 'p1')
  deposerPlan({ id: 'p2', status: 'completed' }, 1000)
  assert.equal(reprendre(cles.plan('p2'), 1000).id, 'p2')
  assert.equal(reprendre(cles.planCourant, 1000), null)
  deposerPlan(null, 1000)
  assert.equal(reprendre(cles.planCourant, 1000), null)
})
