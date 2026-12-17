import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  avecEnergie, compteMood, energieBrute, genresProposes, lireReserve, nomPlaylistMood, phraseEnergie, resumeMood,
  selectionner, sousLigneMood, titresDuMood, REGLAGES_DEFAUT,
} from './moods.js'

const t = (id, extra = {}) => ({
  id, nom: id, artistes: [{ id: `ar-${extra.artiste ?? id}`, nom: extra.artiste ?? id }], image: `img-${id}`,
  duree_ms: 180000, bpm: null, volume: -9, genres: [], annee: 2020, like: false, n: 1, nuit: 0, recent: 1, ...extra,
})

const reserve = (titres) => lireReserve({ titres })

test('lireReserve : champs lus, valeurs absentes à null, ligne sans id écartée', () => {
  const [a] = lireReserve({ titres: [{ id: 'a', bpm: 0, volume: null, genres: ['rap', 3] }, { nom: 'x' }] })
  assert.equal(a.bpm, null)
  assert.equal(a.volume, null)
  assert.deepEqual(a.genres, ['rap'])
  assert.equal(a.like, false)
  assert.equal(lireReserve(null), null)
})

test('energieBrute : volume fort plus énergique, genre doux tire vers le bas, rien sans mesure', () => {
  const fort = energieBrute({ volume: -6, bpm: null, genres: [] })
  const doux = energieBrute({ volume: -13, bpm: null, genres: [] })
  assert.ok(fort > doux)
  assert.ok(energieBrute({ volume: -9, genres: ['french r&b'] }) < energieBrute({ volume: -9, genres: [] }))
  assert.ok(energieBrute({ volume: -9, genres: ['drill'] }) > energieBrute({ volume: -9, genres: [] }))
  assert.equal(energieBrute({ volume: null, bpm: null, genres: ['drill'] }), null)
  assert.ok(energieBrute({ volume: null, bpm: 150, genres: [] }) > 0.8)
})

test('avecEnergie : rang de 0 à 100 dans la bibliothèque, null sans mesure', () => {
  const titres = avecEnergie(reserve([t('a', { volume: -13 }), t('b', { volume: -9 }), t('c', { volume: -5 }), t('d', { volume: null })]))
  const e = Object.fromEntries(titres.map((x) => [x.id, x.energie]))
  assert.deepEqual(e, { a: 0, b: 50, c: 100, d: null })
})

test('titresDuMood : ambiances Nuit, Love, Old school et plage d\'énergie', () => {
  const titres = avecEnergie(reserve([
    t('nuit', { nuit: 3, n: 5, volume: -12 }),
    t('jour', { nuit: 1, n: 5, volume: -11 }),
    t('rnb', { genres: ['french r&b'], volume: -10 }),
    t('vieux', { annee: 2004, volume: -8 }),
    t('fort', { volume: -5 }),
  ]))
  const ids = (mood, energie = [0, 100]) => titresDuMood(titres, mood, { energie, source: 'tout' }).map((x) => x.id)
  assert.deepEqual(ids('nuit'), ['nuit'])
  assert.deepEqual(ids('love'), ['rnb'])
  assert.deepEqual(ids('oldschool'), ['vieux'])
  assert.deepEqual(ids('afond', [75, 100]), ['vieux', 'fort'])
  assert.deepEqual(ids('calme', [0, 25]), ['nuit', 'jour'])
})

test('titresDuMood : source Likes et 6 derniers mois', () => {
  const titres = avecEnergie(reserve([t('a', { like: true, recent: 0 }), t('b', { recent: 2 })]))
  assert.deepEqual(titresDuMood(titres, 'surmesure', { energie: [0, 100], source: 'likes' }).map((x) => x.id), ['a'])
  assert.deepEqual(titresDuMood(titres, 'surmesure', { energie: [0, 100], source: 'recent' }).map((x) => x.id), ['b'])
})

test('selectionner : taille, 2 par artiste, retirés, ordre Montée, genres', () => {
  const titres = avecEnergie(reserve([
    t('a1', { artiste: 'A', volume: -6, n: 9 }), t('a2', { artiste: 'A', volume: -7, n: 8 }), t('a3', { artiste: 'A', volume: -8, n: 7 }),
    t('b1', { artiste: 'B', volume: -12, n: 5, genres: ['drill'] }), t('c1', { artiste: 'C', volume: -10, n: 4 }),
  ]))
  const choix = selectionner(titres, 'surmesure', { ...REGLAGES_DEFAUT, energie: [0, 100], taille: 4 })
  assert.equal(choix.length, 4)
  assert.ok(!choix.some((x) => x.id === 'a3'))
  const energies = choix.map((x) => x.energie)
  assert.deepEqual(energies, [...energies].sort((x, y) => x - y))
  const sans = selectionner(titres, 'surmesure', { ...REGLAGES_DEFAUT, energie: [0, 100], taille: 10 }, { retires: ['b1'] })
  assert.ok(!sans.some((x) => x.id === 'b1'))
  const drill = selectionner(titres, 'surmesure', { ...REGLAGES_DEFAUT, energie: [0, 100], taille: 10, genres: ['drill'] })
  assert.deepEqual(drill.map((x) => x.id), ['b1'])
  const melange = selectionner(titres, 'surmesure', { ...REGLAGES_DEFAUT, energie: [0, 100], taille: 10, ordre: 'melange' }, { graine: 3 })
  assert.equal(melange.length, 4)
})

test('textes', () => {
  assert.equal(nomPlaylistMood('afond'), 'Meloflow · À fond')
  assert.equal(phraseEnergie(1, 0), '1 titre dans cette sélection.')
  assert.equal(phraseEnergie(12, 3), '12 titres dans cette sélection, dont 3 sans énergie connue.')
  const [a] = reserve([t('a', { bpm: 128.4 })])
  assert.equal(sousLigneMood(a), 'a · 128 BPM')
  assert.match(resumeMood([a, a]), /^2 titres · /)
  assert.equal(compteMood(null, 'calme'), null)
  assert.deepEqual(genresProposes(reserve([t('a', { genres: ['rap', 'drill'] }), t('b', { genres: ['rap'] })])), ['rap', 'drill'])
})
