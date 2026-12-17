import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  bornesMois, etatPlaylist, genresDuMois, lignesPochette, phraseOrdre, lireCandidats, moisDepuisAdresse, moisVoisin, nomPlaylist, noter,
  phrasePrecedente, pochettesDe, resumeSelection, selectionner, sousLigne, REGLAGES_DEFAUT,
} from './playlist.js'

const c = (id, n, extra = {}) => ({
  id, nom: id, artistes: [{ id: `ar-${extra.artiste ?? id}`, nom: extra.artiste ?? id }], image: `img-${id}`,
  duree_ms: 180000, n, ms: n * 180000, passes: 0, autres: 0, premiere: `2026-11-${String(10 + n).padStart(2, '0')}T10:00:00Z`,
  decouverte: false, like_le: null, ...extra,
})

const donnees = (candidats, extra = {}) => lireCandidats({
  mois: '2026-11-01', premiere: '2025-01-01T00:00:00Z', mois_actifs: 10, ecoutes: 0, likes: 0, candidats, ...extra,
})

test('lireCandidats refuse une réponse illisible', () => {
  assert.equal(lireCandidats(null), null)
  assert.equal(lireCandidats({ candidats: 'x' }), null)
  const d = donnees([c('a', 3)], { playlist: { spotify_id: 'p', nom: 'N', titres: ['a'] }, precedente: { mois: '2026-10-01', titres: ['b'] } })
  assert.equal(d.candidats[0].dureeMs, 180000)
  assert.deepEqual(d.playlist.titres, ['a'])
  assert.equal(d.precedente.mois, '2026-10-01')
})

test('Signature : un favori de toujours pèse moins qu\'un titre du mois', () => {
  const d = donnees([c('favori', 10, { autres: 200 }), c('mois', 8, { autres: 0 })])
  const [favori, mois] = noter(d, 'signature')
  assert.ok(mois.score > favori.score)
  const [f2, m2] = noter(d, 'plus')
  assert.ok(f2.score > m2.score)
})

test('Découverte : bonus et étiquette Nouveau seulement si l\'historique commence avant', () => {
  const d = donnees([c('a', 5, { decouverte: true }), c('b', 5)])
  const [a, b] = noter(d, 'signature')
  assert.ok(a.score > b.score)
  assert.equal(a.etiquette, 'Nouveau')
  const recent = donnees([c('a', 5, { decouverte: true })], { premiere: '2026-11-03T00:00:00Z' })
  assert.equal(noter(recent, 'signature')[0].etiquette, null)
})

test('Likes du mois : points en plus, et un like sans écoute passe après', () => {
  const d = donnees([c('like', 0, { like_le: '2026-11-02T00:00:00Z', premiere: null }), c('ecoute', 1)])
  const [like, ecoute] = noter(d, 'signature')
  assert.equal(like.etiquette, 'Liké')
  assert.ok(ecoute.score > like.score && like.score > 0)
})

test('Signature : étiquette pour un titre écouté 3 fois plus que d\'habitude', () => {
  const d = donnees([c('a', 9, { autres: 20 })])
  assert.equal(noter(d, 'signature')[0].etiquette, 'Signature')
  assert.equal(noter(d, 'plus')[0].etiquette, null)
})

test('selectionner : taille, plafond par artiste, retirés, mois d\'avant et ordre', () => {
  const d = donnees([
    c('a1', 9, { artiste: 'A' }), c('a2', 8, { artiste: 'A' }), c('a3', 7, { artiste: 'A' }),
    c('b', 6), c('x', 5), c('zero', 0),
  ])
  const notes = noter(d, 'plus')
  const r = { ...REGLAGES_DEFAUT, taille: 10, ordre: 'score' }
  assert.deepEqual(selectionner(notes, r).map((t) => t.id), ['a1', 'a2', 'b', 'x'])
  assert.deepEqual(selectionner(notes, { ...r, maxArtiste: false }).map((t) => t.id), ['a1', 'a2', 'a3', 'b', 'x'])
  assert.deepEqual(selectionner(notes, { ...r, taille: 2 }).map((t) => t.id), ['a1', 'a2'])
  assert.deepEqual(selectionner(notes, r, { retires: ['a1'] }).map((t) => t.id), ['a2', 'a3', 'b', 'x'])
  assert.deepEqual(selectionner(notes, { ...r, sansPrecedente: true }, { precedente: ['b'] }).map((t) => t.id), ['a1', 'a2', 'x'])
  assert.deepEqual(selectionner(notes, { ...r, ordre: 'vecu' }).map((t) => t.id), ['x', 'b', 'a2', 'a1'])
})

test('textes', () => {
  assert.equal(nomPlaylist('2026-11-01'), 'Meloflow · Novembre 2026')
  assert.deepEqual(lignesPochette('2026-08-01'), ['Août', '2026'])
  assert.equal(resumeSelection([{ dureeMs: 3600000 }, { dureeMs: 3120000 }]), '2 titres · 1 h 52')
  assert.equal(sousLigne({ artistes: [{ nom: 'Kavinsky' }], n: 0 }), 'Kavinsky · liké ce mois-ci')
  assert.equal(sousLigne({ artistes: [{ nom: 'M83' }], n: 1 }), 'M83 · 1 écoute')
  assert.deepEqual(pochettesDe([{ image: 'a' }, { image: 'a' }, { image: null }, { image: 'b' }]), ['a', 'b'])
  assert.equal(phrasePrecedente({ mois: '2026-10-01' }), 'Déjà dans la playlist d\'octobre')
  assert.equal(phrasePrecedente({ mois: '2026-09-01' }), 'Déjà dans la playlist de septembre')
  assert.equal(phrasePrecedente(null), 'Aucune playlist le mois d\'avant')
  assert.equal(etatPlaylist(null), 'À créer')
  assert.equal(etatPlaylist({ titres: ['a'] }), 'Créée · 1 titre')
})

test('mois : adresse, voisins et bornes', () => {
  assert.equal(moisDepuisAdresse('2026-11'), '2026-11-01')
  assert.equal(moisDepuisAdresse('2026-13'), null)
  assert.equal(moisDepuisAdresse(undefined), null)
  assert.equal(moisVoisin('2026-01-01', -1), '2025-12-01')
  assert.deepEqual(bornesMois('2026-12-01', '2026-12-17', { premiere: '2026-12-17T08:00:00Z', premierLike: '2019-03-01T00:00:00Z' }), { avant: true, apres: false })
  assert.deepEqual(bornesMois('2019-03-01', '2026-12-17', { premiere: null, premierLike: '2019-03-05T00:00:00Z' }), { avant: false, apres: true })
  assert.deepEqual(bornesMois('2026-12-01', '2026-12-17', {}), { avant: false, apres: false })
})

test('genres : filtre (sans genre connu, le titre reste) et genres du mois', () => {
  const d = donnees([
    c('rap', 9, { genres: ['hip hop', 'trap'] }), c('rock', 8, { genres: ['rock'] }), c('inconnu', 7),
  ])
  assert.deepEqual(genresDuMois(d.candidats), ['hip hop', 'trap', 'rock'])
  const notes = noter(d, 'plus')
  const r = { ...REGLAGES_DEFAUT, ordre: 'score' }
  assert.deepEqual(selectionner(notes, { ...r, genres: ['trap'] }).map((t) => t.id), ['rap', 'inconnu'])
  assert.deepEqual(selectionner(notes, { ...r, genres: [] }).map((t) => t.id), ['rap', 'rock', 'inconnu'])
})

test('ordre Tempo : du plus calme au plus rapide, sans BPM à la fin', () => {
  const d = donnees([c('vite', 9, { bpm: 150 }), c('sans', 8), c('lent', 7, { bpm: 86.5 }), c('zero', 6, { bpm: 0 })])
  const choisis = selectionner(noter(d, 'plus'), { ...REGLAGES_DEFAUT, ordre: 'tempo' })
  assert.deepEqual(choisis.map((t) => t.id), ['lent', 'vite', 'sans', 'zero'])
  assert.equal(sousLigne(choisis[0], 'tempo'), 'lent · 87 BPM')
  assert.equal(sousLigne(choisis[2], 'tempo'), 'sans · BPM inconnu')
  assert.equal(phraseOrdre('tempo', choisis), 'Du plus calme au plus rapide. 2 titres sans BPM connu : à la fin.')
  assert.equal(phraseOrdre('tempo', choisis.slice(0, 2)), 'Du plus calme au plus rapide.')
})
