import { test } from 'node:test'
import assert from 'node:assert/strict'
import { decider } from './acces.js'

test('ouvre avec le module', () => {
  assert.equal(decider({ userId: 'a', acces: { modules: ['repas', 'pepettes'] } }), 'ouvrir')
})

test('refuse sans le module, même avec un accès gardé', () => {
  assert.equal(decider({ userId: 'a', acces: { modules: ['repas'] }, memo: 'a' }), 'sans-module')
})

test('hors ligne : ouvre si ce compte a déjà eu accès sur ce téléphone', () => {
  assert.equal(decider({ userId: 'a', erreur: true, reseau: true, memo: 'a' }), 'ouvrir')
})

test('hors ligne : échec pour un autre compte ou sans accès gardé', () => {
  assert.equal(decider({ userId: 'a', erreur: true, reseau: true, memo: 'b' }), 'echec')
  assert.equal(decider({ userId: 'a', erreur: true, reseau: true, memo: null }), 'echec')
})

test('erreur du serveur : échec, même avec un accès gardé', () => {
  assert.equal(decider({ userId: 'a', erreur: true, reseau: false, memo: 'a' }), 'echec')
})
