import { test } from 'node:test'
import assert from 'node:assert/strict'
import { hauteurApp } from './hauteurEcran.js'

const ecran = { screenWidth: 390, screenHeight: 844 }

test('hors app installée : rien', () => {
  assert.equal(hauteurApp({ standalone: false, innerWidth: 390, innerHeight: 797, ...ecran }), null)
})

test('app installée en portrait : la grande dimension de l\'écran', () => {
  assert.equal(hauteurApp({ standalone: true, innerWidth: 390, innerHeight: 797, ...ecran }), 844)
})

test('app installée en paysage : la petite dimension', () => {
  assert.equal(hauteurApp({ standalone: true, innerWidth: 844, innerHeight: 390, ...ecran }), 390)
})
