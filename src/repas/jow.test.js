import { test } from 'node:test'
import assert from 'node:assert/strict'
import { lireJow, texteDuCollage } from './jow.js'

const LIEN = 'https://app.jow.com/EC0U?action=recipe&recipeId=5ff07c8e203c3f10d9d3b0b6&source=jow'

test('lireJow : partage complet sur une ligne', () => {
  const t = `Saucisse & lentilles - Un plat ultra réconfortant pour les jours de froid ou de pluie ! 🧡 Jow, l’appli de recettes qui fait toutes vos courses ! ${LIEN}`
  assert.deepEqual(lireJow(t), [{ nom: 'Saucisse & lentilles', url: LIEN, recetteId: '5ff07c8e203c3f10d9d3b0b6' }])
})

test('lireJow : texte et lien sur des lignes séparées', () => {
  const t = `Saucisse & lentilles - Un plat\n🧡 Jow, l'appli de recettes qui fait toutes vos courses !\n${LIEN}`
  assert.equal(lireJow(t)[0].nom, 'Saucisse & lentilles')
})

test('lireJow : lien seul, sans nom', () => {
  assert.deepEqual(lireJow(LIEN), [{ nom: '', url: LIEN, recetteId: '5ff07c8e203c3f10d9d3b0b6' }])
})

test('lireJow : ancien lien jow.fr, nom tiré du slug', () => {
  const url = 'https://jow.fr/recipes/chili-sin-carne-4a2b9c'
  assert.deepEqual(lireJow(url), [{ nom: 'Chili sin carne', url, recetteId: 'chili-sin-carne-4a2b9c' }])
})

test('lireJow : plusieurs partages, doublons retirés, rien sans lien', () => {
  const t = `Lasagnes - bon\n${LIEN}\nCurry - top\nhttps://app.jow.com/X?recipeId=abc\nLasagnes\n${LIEN}`
  assert.deepEqual(lireJow(t).map((r) => r.nom), ['Lasagnes', 'Curry'])
  assert.deepEqual(lireJow('Lasagnes maison'), [])
})

test('texteDuCollage : réunit le texte et le lien d’un partage iOS', () => {
  const donnees = { 'text/plain': 'Saucisse & lentilles - Un plat', 'text/uri-list': LIEN }
  const presse = { types: Object.keys(donnees), getData: (t) => donnees[t] ?? '' }
  assert.equal(lireJow(texteDuCollage(presse))[0].nom, 'Saucisse & lentilles')
  assert.equal(lireJow(texteDuCollage(presse))[0].url, LIEN)
})

test('texteDuCollage : lien trouvé dans le HTML, format illisible ignoré', () => {
  const presse = {
    types: ['text/html', 'bizarre'],
    getData: (t) => {
      if (t === 'bizarre') throw new Error('x')
      return t === 'text/html' ? `<a href="${LIEN.replace(/&/g, '&amp;')}">Lasagnes</a>` : ''
    },
  }
  assert.equal(texteDuCollage(presse), LIEN)
  assert.equal(texteDuCollage(null), '')
})
