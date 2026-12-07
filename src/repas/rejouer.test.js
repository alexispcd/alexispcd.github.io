import { test } from 'node:test'
import assert from 'node:assert/strict'
import { rejouer } from './rejouer.js'

const reseau = (e) => e?.reseau === true

test('envoie tout dans l’ordre', async () => {
  const vus = []
  const r = await rejouer([{ n: 1 }, { n: 2 }], async (op) => { vus.push(op.n) }, reseau)
  assert.deepEqual(vus, [1, 2])
  assert.deepEqual(r, { restantes: [], abandonnees: 0 })
})

test('un échec réseau garde l’opération et les suivantes', async () => {
  const r = await rejouer([{ n: 1 }, { n: 2 }, { n: 3 }], async (op) => { if (op.n === 2) throw { reseau: true } }, reseau)
  assert.deepEqual(r, { restantes: [{ n: 2 }, { n: 3 }], abandonnees: 0 })
})

test('un refus du serveur abandonne l’opération, une insertion déjà faite passe', async () => {
  const silence = console.error
  console.error = () => {}
  const file = [{ n: 1, action: 'insert' }, { n: 2, action: 'update' }, { n: 3 }]
  const r = await rejouer(file, async (op) => {
    if (op.n === 1) throw { code: '23505' }
    if (op.n === 2) throw { code: '42501' }
  }, reseau)
  console.error = silence
  assert.deepEqual(r, { restantes: [], abandonnees: 1 })
})
