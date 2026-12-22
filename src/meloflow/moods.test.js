import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  aVerifier, avecClasse, comptes, listeTitres, lireReserve, moodsTries, nomPlaylistMood, reglagesDeDepart,
  resumeMood, selectionner, titresFiltres, REGLAGES_DEFAUT,
} from './moods.js'
import { entreeDe, MOODS } from './criteres.js'

const t = (id, classe, extra = {}) => ({
  id, nom: id, artistes: [{ id: `ar-${extra.artiste ?? id}`, nom: extra.artiste ?? id }], image: `img-${id}`,
  duree_ms: 180000, annee: 2020, like: false, n: 1,
  classe: classe === null ? null : { energie: 50, moods: ['chill'], moments: [], genres: ['rap-fr'], confiance: 0.8, connu: true, perso: false, ...classe },
  ...extra,
})

const reserve = (titres) => lireReserve({ titres })

test('lireReserve : classement lu, illisible ou absent à null', () => {
  const [a, b, c] = lireReserve({ titres: [
    t('a', { energie: 70, moods: ['egotrip', 3], moments: ['route'] }),
    t('b', { moods: [] }),
    t('c', null),
    { nom: 'sans id' },
  ] })
  assert.deepEqual(a.classe, { energie: 70, moods: ['egotrip'], moments: ['route'], genres: ['rap-fr'], confiance: 0.8, connu: true, perso: false })
  assert.equal(b.classe, null)
  assert.equal(c.classe, null)
  assert.equal(lireReserve(null), null)
})

test('aVerifier : confiance basse du modèle, sauf modifié ou validé', () => {
  const [bas, haut, perso, rien] = reserve([
    t('a', { confiance: 0.3 }), t('b', { confiance: 0.5 }), t('c', { confiance: 0.2, perso: true }), t('d', null),
  ])
  assert.deepEqual([bas, haut, perso, rien].map(aVerifier), [true, false, false, false])
})

test('listeTitres : recherche sans accent sur titre et artiste, plus écoutés d\'abord', () => {
  const titres = reserve([
    t('Élan', {}, { n: 1 }), t('Autre', {}, { artiste: 'Hamza', n: 9 }), t('Rien', {}, { n: 5 }),
  ])
  assert.deepEqual(listeTitres(titres).map((x) => x.id), ['Autre', 'Rien', 'Élan'])
  assert.deepEqual(listeTitres(titres, 'elan').map((x) => x.id), ['Élan'])
  assert.deepEqual(listeTitres(titres, ' HAMZA ').map((x) => x.id), ['Autre'])
})

test('comptes et moodsTries : les plus présents d\'abord', () => {
  const titres = reserve([t('a', { moods: ['sombre'] }), t('b', { moods: ['sombre', 'chill'], moments: ['nuit'] }), t('c', null)])
  const { moods, moments } = comptes(titres)
  assert.equal(moods.get('sombre'), 2)
  assert.equal(moments.get('nuit'), 1)
  const tries = moodsTries(titres)
  assert.deepEqual(tries.slice(0, 2).map((m) => m.id), ['sombre', 'chill'])
  assert.equal(tries.length, MOODS.length)
  assert.equal(moodsTries(null), MOODS)
})

test('entreeDe et reglagesDeDepart : mood, moment, sur mesure', () => {
  assert.deepEqual(reglagesDeDepart('melancolique'), { ...REGLAGES_DEFAUT, moods: ['melancolique'], moments: [] })
  assert.deepEqual(reglagesDeDepart('moment-nuit'), { ...REGLAGES_DEFAUT, moods: [], moments: ['nuit'] })
  assert.deepEqual(reglagesDeDepart('surmesure'), { ...REGLAGES_DEFAUT, moods: [], moments: [] })
  assert.equal(entreeDe('calme'), null)
  assert.equal(entreeDe('moment-lune'), null)
})

test('titresFiltres : un des moods, un des moments, plage d\'énergie, titres classés seulement', () => {
  const titres = reserve([
    t('a', { moods: ['sombre'], moments: ['nuit'], energie: 30 }),
    t('b', { moods: ['chill'], moments: ['nuit'], energie: 80 }),
    t('c', { moods: ['sombre'], moments: [], energie: 60 }),
    t('d', null),
  ])
  const ids = (r) => titresFiltres(titres, r).map((x) => x.id)
  assert.deepEqual(ids({}), ['a', 'b', 'c'])
  assert.deepEqual(ids({ moods: ['sombre', 'chill'], moments: ['nuit'] }), ['a', 'b'])
  assert.deepEqual(ids({ moods: ['sombre'], energie: [50, 100] }), ['c'])
})

test('selectionner : taille, 2 par artiste, retirés, ordre Montée', () => {
  const titres = reserve([
    t('a', { energie: 90 }, { artiste: 'X', n: 9 }),
    t('b', { energie: 10 }, { artiste: 'X', n: 8 }),
    t('c', { energie: 50 }, { artiste: 'X', n: 0 }),
    t('d', { energie: 30 }, { n: 3 }),
  ])
  const r = { ...REGLAGES_DEFAUT, moods: [], moments: [], taille: 3 }
  assert.deepEqual(selectionner(titres, r).map((x) => x.id).sort(), ['a', 'b', 'd'])
  assert.deepEqual(selectionner(titres, r).map((x) => x.id), ['b', 'd', 'a'])
  assert.ok(!selectionner(titres, r, { retires: ['a'] }).some((x) => x.id === 'a'))
  assert.equal(selectionner(titres, { ...r, ordre: 'melange' }).length, 3)
})

test('textes et mise à jour', () => {
  assert.equal(nomPlaylistMood('moment-maison'), 'Meloflow : Chill à la maison')
  assert.equal(resumeMood([{ dureeMs: 3600000 }, { dureeMs: 1800000 }]), '2 titres, 1 h 30')
  const titres = reserve([t('a', {}), t('b', {})])
  const classe = { ...titres[0].classe, perso: true }
  assert.equal(avecClasse(titres, 'a', classe)[0].classe.perso, true)
  assert.equal(avecClasse(titres, 'a', classe)[1], titres[1])
})
