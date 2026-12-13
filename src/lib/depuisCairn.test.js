import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ouvertDepuisCairn } from './depuisCairn.js'

const memoire = () => {
  const m = new Map()
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }
}

test('ouvertDepuisCairn : lu dans l’URL puis gardé pour la session', () => {
  const s = memoire()
  assert.equal(ouvertDepuisCairn('', s, 'cle'), false)
  assert.equal(ouvertDepuisCairn('?depuis=cairn', s, 'cle'), true)
  assert.equal(ouvertDepuisCairn('', s, 'cle'), true)
})

test('ouvertDepuisCairn : stockage indisponible', () => {
  const casse = { getItem: () => { throw new Error('x') }, setItem: () => { throw new Error('x') } }
  assert.equal(ouvertDepuisCairn('?depuis=cairn', casse, 'cle'), true)
  assert.equal(ouvertDepuisCairn('', casse, 'cle'), false)
})

test('ouvertDepuisCairn : une clé par app', () => {
  const s = memoire()
  assert.equal(ouvertDepuisCairn('?depuis=cairn', s, 'repas-depuis-cairn'), true)
  assert.equal(ouvertDepuisCairn('', s, 'taches-depuis-cairn'), false)
})
