import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CLES_PREFERENCES, lireReglage, reglagesDepuisPreferences, resoudreSombre } from './apparence.js'

test('lireReglage : valeurs admises gardées', () => {
  assert.equal(lireReglage('theme', 'dark'), 'dark')
  assert.equal(lireReglage('theme', 'light'), 'light')
  assert.equal(lireReglage('theme', 'auto'), 'auto')
})

test('lireReglage : valeur inconnue ou absente, défaut', () => {
  assert.equal(lireReglage('theme', null), 'auto')
  assert.equal(lireReglage('theme', 'sepia'), 'auto')
})

test('resoudreSombre : auto suit le système, sinon le choix', () => {
  assert.equal(resoudreSombre('auto', true), true)
  assert.equal(resoudreSombre('auto', false), false)
  assert.equal(resoudreSombre('dark', false), true)
  assert.equal(resoudreSombre('light', true), false)
  assert.equal(resoudreSombre('inconnu', true), true)
})

test('reglagesDepuisPreferences : lit le thème, ignore les valeurs inconnues', () => {
  assert.deepEqual(CLES_PREFERENCES, ['dark_mode'])
  assert.deepEqual(reglagesDepuisPreferences([
    { key: 'dark_mode', value: 'auto' },
    { key: 'press_style', value: 'agrandit' },
  ]), { theme: 'auto' })
  assert.deepEqual(reglagesDepuisPreferences([{ key: 'dark_mode', value: 'bizarre' }]), {})
  assert.deepEqual(reglagesDepuisPreferences([]), {})
  assert.deepEqual(reglagesDepuisPreferences(undefined), {})
})
