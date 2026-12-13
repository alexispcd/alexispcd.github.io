// Tests du brouillon de l'assistant Training (node:test, sans dépendance).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  ETAPE, emptyDraft, stepRaison, stepValid, todayISODate, nombreSemaines, paliers,
  objectifSec, predictionSec, buildPayload, sourceParDefaut, resolveDistanceM,
  lireTemps, joursAvant, premiereEtapeIncomplete, garderPourConnexion, lireBrouillonGarde, oublierBrouillonGarde,
} from './draft.js'

// Date locale à n jours d'aujourd'hui (ISO yyyy-MM-dd).
const inDays = (n) => {
  const d = new Date()
  d.setHours(12, 0, 0, 0)
  d.setDate(d.getDate() + n)
  const pad = (x) => String(x).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

const PREDICTIONS = { five_k: '21:17', ten_k: '44:05', half: '1:38:56', marathon: '3:30:12' }
const complet = {
  ...emptyDraft,
  name: 'Pr 10k',
  date: inDays(60),
  distancePreset: 10000,
  source: 'coros',
  formeImportee: true,
  vmaKmh: '16.6',
  thresholdPace: '4:27',
  vo2max: '58',
  predictions: PREDICTIONS,
  objectif: 'realiste',
}
const ctx = { connectees: ['coros'] }

const CAS = [
  { e: 'nom', d: emptyDraft, raison: 'Indique le nom de ta course.' },
  { e: 'nom', d: { ...emptyDraft, name: '   ' }, raison: 'Indique le nom de ta course.' },
  { e: 'nom', d: complet, raison: null },
  { e: 'date', d: { ...complet, date: '' }, raison: 'Choisis une date de course à venir.' },
  { e: 'date', d: { ...complet, date: todayISODate() }, raison: 'Choisis une date de course à venir.' },
  { e: 'date', d: complet, raison: null },
  { e: 'distance', d: { ...complet, distancePreset: null }, raison: 'Indique la distance de ta course.' },
  { e: 'distance', d: { ...complet, distancePreset: 'autre', distanceAutreKm: '' }, raison: 'Indique la distance de ta course.' },
  { e: 'distance', d: { ...complet, distancePreset: 'autre', distanceAutreKm: '15,5' }, raison: null },
  { e: 'distance', d: { ...complet, elevationM: 'abc' }, raison: 'Indique un dénivelé en mètres, ou laisse vide.' },
  { e: 'debut', d: { ...complet, startChoice: 'custom', startCustom: inDays(-1) }, raison: 'Choisis un début entre aujourd\'hui et la course.' },
  { e: 'debut', d: { ...complet, startChoice: 'custom', startCustom: inDays(61) }, raison: 'Choisis un début entre aujourd\'hui et la course.' },
  { e: 'debut', d: { ...complet, startChoice: 'custom', startCustom: '' }, raison: 'Choisis un début entre aujourd\'hui et la course.' },
  { e: 'debut', d: { ...complet, startChoice: 'monday' }, raison: null },
  { e: 'forme', d: complet, c: { connectees: [] }, raison: 'Connecte Coros ou choisis une autre source.' },
  { e: 'forme', d: { ...complet, formeImportee: false }, raison: 'Importe ton bilan pour continuer.' },
  { e: 'forme', d: { ...complet, source: null, vmaKmh: '' }, raison: 'Indique ta VMA, entre 10 et 25 km/h.' },
  { e: 'forme', d: { ...complet, source: null, vmaKmh: '26' }, raison: 'Indique ta VMA, entre 10 et 25 km/h.' },
  { e: 'forme', d: { ...complet, source: null, vmaKmh: '16,5', thresholdPace: '4h' }, raison: 'Écris ton allure seuil en m:ss, ou laisse vide.' },
  { e: 'forme', d: { ...complet, source: null, vmaKmh: '16,5', thresholdPace: '' }, raison: null },
  { e: 'objectif', d: { ...complet, objectif: null }, raison: 'Choisis un objectif.' },
  { e: 'objectif', d: { ...complet, objectif: 'autre', goalSec: 0 }, raison: 'Choisis un objectif.' },
  { e: 'objectif', d: { ...complet, objectif: 'autre', goalSec: 2600 }, raison: null },
  { e: 'objectif', d: { ...complet, source: null, objectif: null, goalSec: 2700 }, raison: null },
  { e: 'objectif', d: { ...complet, source: null, objectif: null, goalSec: null }, raison: 'Règle ton temps visé sur les roues.' },
  { e: 'courses', d: emptyDraft, raison: null },
  { e: 'remarques', d: emptyDraft, raison: null },
  { e: 'recap', d: complet, raison: null },
  { e: 'recap', d: { ...complet, objectif: null }, raison: 'Choisis un objectif.' },
]

test('stepRaison donne la première condition non remplie', () => {
  for (const { e, d, c, raison } of CAS) {
    assert.equal(stepRaison(ETAPE[e], d, c ?? ctx), raison, `étape ${e}, ${JSON.stringify(d)}`)
    assert.equal(stepValid(ETAPE[e], d, c ?? ctx), raison === null)
  }
})

test('premiereEtapeIncomplete renvoie la première étape à reprendre', () => {
  assert.equal(premiereEtapeIncomplete(complet, ctx), null)
  assert.equal(premiereEtapeIncomplete({ ...complet, date: '' }, ctx), ETAPE.date)
})

test('nombreSemaines suit le découpage du serveur', () => {
  // Lundi 5 oct au dimanche 20 déc 2026 : Pr 10k, 11 semaines.
  assert.equal(nombreSemaines('2026-10-05', '2026-12-20'), 11)
  // Mardi 14 juillet au dimanche 13 sept 2026 : Auray Vannes, 9 semaines.
  assert.equal(nombreSemaines('2026-07-14', '2026-09-13'), 9)
  assert.equal(nombreSemaines('', '2026-09-13'), 0)
  assert.equal(nombreSemaines('2026-09-14', '2026-09-13'), 0)
})

test('paliers de l\'objectif depuis la prédiction 44:05', () => {
  assert.deepEqual(paliers(2645).map((p) => p.sec), [2645, 2592, 2539])
  assert.deepEqual(paliers(null), [])
  assert.equal(predictionSec(complet), 2645)
  assert.equal(predictionSec({ ...complet, distancePreset: 'autre' }), null)
  assert.equal(objectifSec({ ...complet, objectif: 'tresAmbitieux' }), 2539)
})

test('lireTemps, resolveDistanceM, joursAvant', () => {
  assert.equal(lireTemps('1:38:56'), 5936)
  assert.equal(lireTemps('44:05'), 2645)
  assert.equal(lireTemps('x'), null)
  assert.equal(resolveDistanceM({ ...emptyDraft, distancePreset: 'autre', distanceAutreKm: '23,4' }), 23400)
  assert.equal(joursAvant('2026-12-20', '2026-10-28'), 53)
})

test('sourceParDefaut : première source connectée qui donne la forme, sinon Aucune', () => {
  assert.equal(sourceParDefaut(['coros']), 'coros')
  assert.equal(sourceParDefaut([]), null)
})

test('buildPayload : source, objectif, forme', () => {
  const p = buildPayload(complet)
  assert.equal(p.source, 'coros')
  assert.equal(p.goal_time_sec, 2645)
  assert.equal(p.fitness_snapshot.source, 'coros')
  assert.equal(p.fitness_snapshot.vma_kmh, 16.6)
  assert.equal(p.fitness_snapshot.threshold_pace_sec, 267)
  assert.equal(p.race.distance_m, 10000)
  const manuel = buildPayload({ ...complet, source: null, objectif: 'autre', goalSec: 2700, vmaKmh: '16,2' })
  assert.equal(manuel.source, null)
  assert.equal(manuel.fitness_snapshot.source, 'manual')
  assert.equal(manuel.fitness_snapshot.predictions, undefined)
  assert.equal(manuel.fitness_snapshot.vma_kmh, 16.2)
})

test('brouillon gardé le temps d\'une connexion', () => {
  const memoire = new Map()
  const stockage = {
    getItem: (k) => memoire.get(k) ?? null,
    setItem: (k, v) => memoire.set(k, v),
    removeItem: (k) => memoire.delete(k),
  }
  garderPourConnexion({ ...complet, formeImportee: false }, ETAPE.forme, stockage, 1000)
  const repris = lireBrouillonGarde(stockage, 2000)
  assert.equal(repris.step, ETAPE.forme)
  assert.equal(repris.draft.name, 'Pr 10k')
  assert.equal(lireBrouillonGarde(stockage, 1000 + 2 * 60 * 60 * 1000), null)
  oublierBrouillonGarde(stockage)
  assert.equal(lireBrouillonGarde(stockage, 2000), null)
})

test('course passée : raison et conversion', async () => {
  const { courseVide, raisonCourse, versCourse } = await import('./draft.js')
  assert.equal(raisonCourse(courseVide), 'Indique le nom de la course.')
  const c = { name: ' 10 km de Vannes ', distanceKm: '10', date: '2026-04-12', timeSec: 2776 }
  assert.equal(raisonCourse(c), null)
  assert.equal(raisonCourse({ ...c, timeSec: 0 }), 'Indique ton temps.')
  assert.deepEqual(versCourse(c), { name: '10 km de Vannes', distance_m: 10000, date: '2026-04-12', time_sec: 2776 })
})
