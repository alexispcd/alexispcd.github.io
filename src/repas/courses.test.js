import { test } from 'node:test'
import assert from 'node:assert/strict'
import { connuDe, lireQuantite, lireSaisie, parRayon, suggestions, texteQuantite, uniteDe } from './courses.js'

test('unités et quantités', () => {
  assert.equal(uniteDe('Litres'), 'L')
  assert.equal(uniteDe('boites'), 'boîte')
  assert.equal(uniteDe('sel'), null)
  assert.equal(lireQuantite('1,5'), 1.5)
  assert.equal(lireQuantite('0'), null)
  assert.equal(lireQuantite('abc'), null)
  assert.equal(texteQuantite(1.5, 'kg'), '1,5 kg')
  assert.equal(texteQuantite(3, 'pce'), '3 pce')
  assert.equal(texteQuantite(2, 'boîte'), '2 boîtes')
  assert.equal(texteQuantite(1.5, 'bouteille'), '1,5 bouteille')
  assert.equal(texteQuantite(null, null), '')
})

test('saisie libre découpée', () => {
  assert.deepEqual(lireSaisie('2 L lait'), { nom: 'Lait', quantite: 2, unite: 'L' })
  assert.deepEqual(lireSaisie('500g farine'), { nom: 'Farine', quantite: 500, unite: 'g' })
  assert.deepEqual(lireSaisie('x3 citrons'), { nom: 'Citrons', quantite: 3, unite: 'pce' })
  assert.deepEqual(lireSaisie('citrons x3'), { nom: 'Citrons', quantite: 3, unite: 'pce' })
  assert.deepEqual(lireSaisie('lait 1,5 L'), { nom: 'Lait', quantite: 1.5, unite: 'L' })
  assert.deepEqual(lireSaisie('4 yaourts nature'), { nom: 'Yaourts nature', quantite: 4, unite: 'pce' })
  assert.equal(lireSaisie('lait'), null)
  assert.equal(lireSaisie('2 a'), null)
})

test('articles connus et suggestions', () => {
  const connus = [
    { name_key: 'lait', name: 'Lait', aisle_id: 'frais', used_at: '2026-12-01' },
    { name_key: 'lait de coco', name: 'Lait de coco', aisle_id: 'epicerie', used_at: '2026-12-05' },
    { name_key: 'lait d\'avoine', name: 'Lait d\'avoine', aisle_id: 'frais', used_at: '2026-11-01' },
  ]
  assert.equal(connuDe(connus, 'LAIT ').aisle_id, 'frais')
  assert.equal(connuDe(connus, 'beurre'), null)
  assert.deepEqual(suggestions(connus, 'lait').map((c) => c.name), ['Lait de coco', 'Lait d\'avoine'])
  assert.deepEqual(suggestions(connus, ''), [])
})

test('articles par rayon', () => {
  const rayons = [{ id: 'b', position: 2 }, { id: 'a', position: 1 }, { id: 'c', position: 3 }]
  const articles = [
    { id: 2, aisle_id: 'a', created_at: '2' }, { id: 1, aisle_id: 'a', created_at: '1' }, { id: 3, aisle_id: 'c', created_at: '1' },
  ]
  assert.deepEqual(parRayon(rayons, articles).map((g) => [g.rayon.id, g.articles.map((x) => x.id)]), [['a', [1, 2]], ['c', [3]]])
})
