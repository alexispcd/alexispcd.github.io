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
    ecoutes: 0, likes: 0, phrase: 'Première collecte dans moins de 30 minutes.', erreur: null,
  })
})

test('resumeCollecte : écoutes et erreur', () => {
  const r = resumeCollecte({
    ecoutes: 40, likes: 3, premiere: '2019-05-04T12:00:00Z', synchroLe: '2026-12-17T09:30:00Z', erreur: 'Spotify ne répond pas.',
  }, MAINTENANT)
  assert.equal(r.phrase, 'Écoutes depuis le 4 mai 2019. Mis à jour il y a 30 minutes.')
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
  const l = lignesEnrichissement({ artistes: 719, artistes_lus: 300, artistes_genres: 212, titres: 1528, titres_lus: 1528, titres_bpm: 640 })
  assert.equal(esp(l.genres), '212 artistes · lecture 300 sur 719 · MusicBrainz et Spotify')
  assert.equal(esp(l.tempo), '640 titres sur 1 528 · Deezer')
  assert.equal(l.enCours, true)
  assert.equal(l.energie, null)
  const e = lignesEnrichissement({ artistes: 1, artistes_lus: 1, titres: 1528, titres_lus: 1528, titres_bpm: 640, titres_energie: 1412 })
  assert.equal(esp(e.energie), '1 412 titres sur 1 528 · volume Deezer, tempo et genres')
  assert.equal(lignesEnrichissement(null), null)
})
