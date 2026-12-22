import test from 'node:test'
import assert from 'node:assert/strict'
import { FRANCE, ZOOM_LIEU, garderLieu, vueDeRepli } from './lieu.js'

const memoire = () => {
  const m = new Map()
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }
}

test('sans endroit gardé : la France entière', () => {
  assert.deepEqual(vueDeRepli(memoire()), FRANCE)
})

test('dernier endroit gardé et relu', () => {
  const s = memoire()
  garderLieu({ lat: 47.6, lng: -2.7 }, s)
  assert.deepEqual(vueDeRepli(s), { lat: 47.6, lng: -2.7, zoom: ZOOM_LIEU })
})

test('valeur abîmée ou stockage refusé : la France entière', () => {
  const abime = (v) => ({ getItem: () => v })
  assert.deepEqual(vueDeRepli(abime('{')), FRANCE)
  assert.deepEqual(vueDeRepli(abime('{"lat":"47","lng":2}')), FRANCE)
  assert.deepEqual(vueDeRepli(abime('{"lat":470,"lng":2}')), FRANCE)
  const refuse = { getItem: () => { throw new Error('x') }, setItem: () => { throw new Error('x') } }
  assert.doesNotThrow(() => garderLieu({ lat: 1, lng: 2 }, refuse))
  assert.deepEqual(vueDeRepli(refuse), FRANCE)
})
