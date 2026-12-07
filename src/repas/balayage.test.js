import { test } from 'node:test'
import assert from 'node:assert/strict'
import { LARGEUR, bulles, decalage, ouvreApres } from './balayage.js'

test('decalage : suit le doigt vers la gauche, jamais vers la droite', () => {
  assert.equal(decalage(0, -50), -50)
  assert.equal(decalage(0, 30), 0)
  assert.equal(decalage(-LARGEUR, 40), -LARGEUR + 40)
  assert.equal(decalage(-LARGEUR, 200), 0)
})

test('decalage : élastique au-delà de l’ouverture, borné', () => {
  assert.equal(decalage(0, -LARGEUR - 100), -LARGEUR - 30)
  assert.equal(decalage(0, -1000), -LARGEUR - 60)
})

test('ouvreApres : seuil à 40 % de la largeur', () => {
  assert.equal(ouvreApres(-50), true)
  assert.equal(ouvreApres(-40), false)
  assert.equal(ouvreApres(0), false)
})

test('bulles : la corbeille sort avant le crayon', () => {
  assert.deepEqual(bulles(0), { corbeille: 0, crayon: 0 })
  const mi = bulles(-LARGEUR / 2)
  assert.ok(mi.corbeille > mi.crayon)
  assert.deepEqual(bulles(-LARGEUR), { corbeille: 1, crayon: 1 })
  assert.deepEqual(bulles(-LARGEUR - 30), { corbeille: 1, crayon: 1 })
})
