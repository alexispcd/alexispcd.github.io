import { test } from 'node:test'
import assert from 'node:assert/strict'
import { decouper, ecouteDepuisExport, estFichierAudio, fusionnerEcoutes, lireFichierExport } from './export.js'

const ID = '4uLU6hMCjMI75M1A2tKUQC'
const ligne = (champs = {}) => ({
  ts: '2024-03-02T18:04:11Z',
  ms_played: 201345.4,
  spotify_track_uri: `spotify:track:${ID}`,
  master_metadata_track_name: ' Titre ',
  master_metadata_album_artist_name: 'Artiste',
  master_metadata_album_album_name: 'Album',
  skipped: false,
  ip_addr: '1.2.3.4',
  conn_country: 'FR',
  ...champs,
})

test('ecouteDepuisExport : titre, date, durée et passage, sans champs techniques', () => {
  assert.deepEqual(ecouteDepuisExport(ligne()), {
    track_id: ID,
    ecoute_le: '2024-03-02T18:04:11.000Z',
    ms_ecoute: 201345,
    passe: false,
    nom: 'Titre',
    artiste: 'Artiste',
    album: 'Album',
  })
})

test('ecouteDepuisExport : écarte épisodes, fichiers locaux et dates illisibles', () => {
  assert.equal(ecouteDepuisExport(ligne({ spotify_track_uri: null, episode_name: 'Ep' })), null)
  assert.equal(ecouteDepuisExport(ligne({ spotify_track_uri: 'spotify:local:a:b:c:12' })), null)
  assert.equal(ecouteDepuisExport(ligne({ ts: 'hier' })), null)
  assert.equal(ecouteDepuisExport(null), null)
})

test('ecouteDepuisExport : durée et passage absents restent vides', () => {
  const e = ecouteDepuisExport(ligne({ ms_played: undefined, skipped: null }))
  assert.equal(e.ms_ecoute, null)
  assert.equal(e.passe, null)
})

test('lireFichierExport : compte les lignes ignorées', () => {
  const r = lireFichierExport(JSON.stringify([ligne(), ligne({ spotify_track_uri: null })]))
  assert.equal(r.ecoutes.length, 1)
  assert.equal(r.ignorees, 1)
})

test('lireFichierExport : refuse un texte qui n\'est pas une liste JSON', () => {
  assert.equal(lireFichierExport('{'), null)
  assert.equal(lireFichierExport('{"a":1}'), null)
})

test('estFichierAudio : seulement les écoutes musicales', () => {
  assert.equal(estFichierAudio('Streaming_History_Audio_2023-2024_3.json'), true)
  assert.equal(estFichierAudio('Streaming_History_Video_2023.json'), false)
  assert.equal(estFichierAudio('ReadMeFirst_ExtendedStreamingHistory.pdf'), false)
})

test('fusionnerEcoutes : sans doublon, dans l\'ordre du temps', () => {
  const a = ecouteDepuisExport(ligne({ ts: '2024-03-02T18:04:11Z' }))
  const b = ecouteDepuisExport(ligne({ ts: '2023-01-01T00:00:00Z' }))
  assert.deepEqual(fusionnerEcoutes([[a, b], [a]]), [b, a])
})

test('decouper : paquets de la taille demandée', () => {
  assert.deepEqual(decouper([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]])
  assert.deepEqual(decouper([], 2), [])
})
