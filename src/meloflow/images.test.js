import { test } from 'node:test'
import assert from 'node:assert/strict'
import { adressesAAttendre } from './images.js'

test('adressesAAttendre : valides, sans doublon, coupées au maximum', () => {
  assert.deepEqual(adressesAAttendre(['a', null, 'b', 'a', '', 'c'], 2), ['a', 'b'])
  assert.deepEqual(adressesAAttendre(undefined), [])
  assert.equal(adressesAAttendre(Array.from({ length: 40 }, (_, i) => `u${i}`)).length, 15)
})
