import { test } from 'node:test'
import assert from 'node:assert/strict'
import { bilanImport, compter, depuis, lignesEnrichissement, resumeCollecte } from './collecte.js'

const MAINTENANT = Date.parse('2026-12-17T10:00:00Z')
const espaces = (s) => s.replace(/\s/g, ' ')

test('depuis : écart lisible', () => {
  assert.equal(depuis('2026-12-17T09:48:00Z', MAINTENANT), 'il y a 12 minutes')
  assert.equal(depuis('2026-12-17T09:59:50Z', MAINTENANT), 'à l\'instant')
  assert.equal(depuis('2026-12-16T10:00:00Z', MAINTENANT), 'hier')
})

test('compter : accord et milliers', () => {
  assert.equal(compter(1, 'écoute'), '1 écoute')
  assert.equal(espaces(compter(12345, 'écoute')), '12 345 écoutes')
})

test('resumeCollecte : avant le premier passage', () => {
  assert.deepEqual(resumeCollecte({ ecoutes: 0, likes: 0 }, MAINTENANT), {
    ecoutes: 0, likes: 0, phrase: 'Première collecte dans moins de 30 minutes.', maj: 'Dans moins de 30 minutes', erreur: null,
  })
})

test('resumeCollecte : écoutes et erreur', () => {
  const r = resumeCollecte({
    ecoutes: 40, likes: 3, premiere: '2019-05-04T12:00:00Z', synchroLe: '2026-12-17T09:30:00Z', erreur: 'Spotify ne répond pas.',
  }, MAINTENANT)
  assert.equal(r.phrase, 'Écoutes depuis le 4 mai 2019. Mis à jour il y a 30 minutes.')
  assert.equal(r.maj, 'Il y a 30 minutes')
  assert.equal(r.erreur, 'Spotify ne répond pas.')
})

test('bilanImport', () => {
  assert.equal(bilanImport({ recues: 10, ajoutees: 10, ignorees: 0 }), '10 écoutes ajoutées.')
  assert.equal(
    bilanImport({ recues: 10, ajoutees: 7, ignorees: 1 }),
    '7 écoutes ajoutées. 3 déjà enregistrées. 1 ligne ignorée (titres locaux ou illisibles).',
  )
})

test('lignesEnrichissement', () => {
  const esp = (t) => t.replace(/\u202f|\u00a0/g, ' ')
  const l = lignesEnrichissement({ titres: 1528, titres_lus: 300, titres_bpm: 64, titres_classes: 0 })
  assert.equal(esp(l.classement), '0 sur 1 528')
  assert.equal(esp(l.tempo), '64 titres')
  const e = lignesEnrichissement({ titres: 1528, titres_lus: 1528, titres_bpm: 640, titres_classes: 1412 })
  assert.equal(esp(e.classement), '1 412 sur 1 528')
  assert.equal(esp(e.tempo), '640 titres')
  assert.equal(lignesEnrichissement(null), null)
})
