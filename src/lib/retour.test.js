// Tests du retour après une action (node:test).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { revenir } from './retour.js'

const espion = () => {
  const appels = []
  const navigate = (...args) => appels.push(args)
  return { navigate, appels }
}

test('venue de l\'app : on remonte l\'historique', () => {
  const { navigate, appels } = espion()
  revenir(navigate, { key: 'abc' }, '/renfo', { state: { x: 1 } })
  assert.deepEqual(appels, [[-1, { direction: 'back' }]])
})

test('lien direct : replace vers la cible avec ses options', () => {
  const { navigate, appels } = espion()
  revenir(navigate, { key: 'default' }, '/renfo', { state: { x: 1 } })
  assert.deepEqual(appels, [['/renfo', { replace: true, direction: 'back', state: { x: 1 } }]])
})
