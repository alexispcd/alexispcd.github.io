import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ouvertDepuisCairn } from './ecran.js'

const memoire = () => {
  const m = new Map()
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }
}

test('ouvertDepuisCairn : lu dans l’URL puis gardé pour la session', () => {
  const s = memoire()
  assert.equal(ouvertDepuisCairn('', s), false)
  assert.equal(ouvertDepuisCairn('?depuis=cairn', s), true)
  assert.equal(ouvertDepuisCairn('', s), true)
})

test('ouvertDepuisCairn : stockage indisponible', () => {
  const casse = { getItem: () => { throw new Error('x') }, setItem: () => { throw new Error('x') } }
  assert.equal(ouvertDepuisCairn('?depuis=cairn', casse), true)
  assert.equal(ouvertDepuisCairn('', casse), false)
})
