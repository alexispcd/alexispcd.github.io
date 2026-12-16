import { test } from 'node:test'
import assert from 'node:assert/strict'
import { carteConnexion, lireRetourSpotify, lireStatut } from './connexion.js'

test('lireStatut : connectée avec son profil', () => {
  assert.deepEqual(
    lireStatut({ etat: 'connectee', profil: { nom: 'Alex', image: 'https://i/x' } }),
    { etat: 'connectee', profil: { nom: 'Alex', image: 'https://i/x' } },
  )
})

test('lireStatut : profil absent ou ignoré hors connexion', () => {
  assert.deepEqual(lireStatut({ etat: 'connectee', profil: null }), { etat: 'connectee', profil: null })
  assert.deepEqual(lireStatut({ etat: 'expiree', profil: { nom: 'x' } }), { etat: 'expiree', profil: null })
  assert.deepEqual(lireStatut({ etat: 'connectee', profil: { nom: 'A', image: 3 } }), { etat: 'connectee', profil: { nom: 'A', image: null } })
})

test('lireStatut : réponse illisible', () => {
  assert.equal(lireStatut(null), null)
  assert.equal(lireStatut({}), null)
  assert.equal(lireStatut({ etat: 'autre' }), null)
})

test('carteConnexion : une carte pour chaque état non utilisable', () => {
  assert.equal(carteConnexion('absente').action, 'connecter')
  assert.equal(carteConnexion('expiree').action, 'connecter')
  assert.equal(carteConnexion('refusee').action, 'relire')
  assert.equal(carteConnexion('connectee'), null)
})

test('lireRetourSpotify : retour réussi ou en échec, autres paramètres gardés', () => {
  assert.deepEqual(lireRetourSpotify('?depuis=cairn&source=spotify&connexion=ok'), { ok: true, search: '?depuis=cairn' })
  assert.deepEqual(lireRetourSpotify('?source=spotify&connexion=echec'), { ok: false, search: '' })
})

test('lireRetourSpotify : rien sans retour Spotify', () => {
  assert.equal(lireRetourSpotify(''), null)
  assert.equal(lireRetourSpotify('?source=coros&connexion=ok'), null)
  assert.equal(lireRetourSpotify('?source=spotify'), null)
})
