import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  emailValide, etiquetteLigne, listeFr, nombreChangements, pastillesFiche, phraseChangements,
  phraseDates, phraseDesactivation, recemmentConnectes, rechercher, titreSuppression, tousLesComptes,
} from './comptes.js'

const moi = { id: 'a', email: 'moi@x.fr', role: 'admin', last_sign_in_at: '2026-12-12T10:00:00Z', created_at: '2026-06-09T10:00:00Z', sources: ['coros'], modules: ['training'] }
const b = { id: 'b', email: 'bob@x.fr', role: 'user', last_sign_in_at: '2026-09-09T10:00:00Z', created_at: '2026-09-08T10:00:00Z', sources: [], modules: ['cotes', 'training'] }
const c = { id: 'c', email: 'claire@x.fr', role: 'user', last_sign_in_at: null, created_at: '2026-12-01T10:00:00Z', sources: [], modules: [] }
const d = { id: 'd', email: 'dan@x.fr', role: 'user', last_sign_in_at: '2026-12-10T10:00:00Z', created_at: '2026-12-01T10:00:00Z', sources: [], modules: [] }
const comptes = [d, c, b, moi]
const attribuables = [{ id: 'training', name: 'Training' }, { id: 'renfo', name: 'Renfo' }, { id: 'cotes', name: 'Côtes' }]

test('tousLesComptes : toi d\'abord, puis par e-mail', () => {
  assert.deepEqual(tousLesComptes(comptes, 'a').map((x) => x.id), ['a', 'b', 'c', 'd'])
})

test('recemmentConnectes : 3 au plus, sans les jamais connectés', () => {
  assert.deepEqual(recemmentConnectes(comptes).map((x) => x.id), ['a', 'd', 'b'])
  assert.deepEqual(recemmentConnectes(comptes, 2).map((x) => x.id), ['a', 'd'])
})

test('rechercher : sans casse, espaces ignorés', () => {
  assert.deepEqual(rechercher(comptes, 'a', '  CLA ').map((x) => x.id), ['c'])
  assert.deepEqual(rechercher(comptes, 'a', 'zzz'), [])
})

test('etiquetteLigne', () => {
  assert.equal(etiquetteLigne(moi, 'a'), 'Toi')
  assert.equal(etiquetteLigne(b, 'a'), null)
  assert.equal(etiquetteLigne(c, 'a'), 'Jamais connecté')
  assert.equal(etiquetteLigne({ ...b, disabled: true }, 'a'), 'Désactivé')
})

test('pastillesFiche : jamais le nom d\'un service', () => {
  assert.deepEqual(pastillesFiche(moi, 'a').map((p) => p.texte), ['Toi', 'Admin', 'Source connectée'])
  assert.deepEqual(pastillesFiche({ ...c, disabled: true }, 'a').map((p) => p.texte), ['Désactivé', 'Jamais connecté', 'Aucune source'])
})

test('phraseDates', () => {
  assert.equal(phraseDates(b), 'Créé le mar 8 sept · dernière connexion mer 9 sept')
  assert.equal(phraseDates(c), 'Créé le mar 1 déc · jamais connecté')
})

test('phraseDesactivation : fin du bannissement moins 876000 h', () => {
  const debut = new Date('2026-12-10T12:00:00Z').getTime()
  const fin = new Date(debut + 876000 * 3600 * 1000).toISOString()
  assert.equal(phraseDesactivation({ disabled: true, banned_until: fin }), 'Désactivé depuis le jeu 10 déc')
  assert.equal(phraseDesactivation({ disabled: false, banned_until: null }), null)
})

test('titreSuppression et listeFr', () => {
  assert.equal(listeFr(['A', 'B', 'C']), 'A, B et C')
  assert.equal(titreSuppression(b, attribuables), 'Supprimer bob@x.fr ? Il perd l\'accès à Training et Côtes. Ses données sont effacées. Cette action est définitive.')
  assert.equal(titreSuppression(c, attribuables), 'Supprimer claire@x.fr ? Il n\'a aucun module. Ses données sont effacées. Cette action est définitive.')
})

test('changements', () => {
  assert.equal(nombreChangements(['a', 'b'], ['b', 'c']), 2)
  assert.equal(phraseChangements(1), '1 changement en attente')
  assert.equal(phraseChangements(2), '2 changements en attente')
})

test('emailValide', () => {
  assert.equal(emailValide(' nom@e-mail.fr '), true)
  assert.equal(emailValide('nom@'), false)
})
