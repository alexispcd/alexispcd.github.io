import { test } from 'node:test'
import assert from 'node:assert/strict'
import { creerLecteur } from './lecteur.js'

const fauxAudio = () => {
  const ecoutes = {}
  return {
    src: '', joues: [], pauses: 0,
    play() { this.joues.push(this.src); return Promise.resolve() },
    pause() { this.pauses++ },
    addEventListener(nom, fn) { ecoutes[nom] = fn },
    finir() { ecoutes.ended() },
  }
}

const monter = (urls, horloge = { t: 0 }) => {
  const audio = fauxAudio()
  const appels = []
  const lecteur = creerLecteur({
    chercherUrl: async (id) => { appels.push(id); return urls[id] ?? null },
    creerAudio: () => audio,
    maintenant: () => horloge.t,
  })
  return { lecteur, audio, appels, horloge }
}

test('lire : silence dans le geste, puis l\'extrait, statut joue', async () => {
  const { lecteur, audio } = monter({ a: 'https://x/a.mp3' })
  const fin = lecteur.lire('a')
  assert.deepEqual(lecteur.etat(), { id: 'a', statut: 'charge' })
  assert.match(audio.joues[0], /^data:audio\/wav/)
  await fin
  assert.equal(audio.joues[1], 'https://x/a.mp3')
  assert.deepEqual(lecteur.etat(), { id: 'a', statut: 'joue' })
})

test('basculer : le même titre s\'arrête, un autre le remplace', async () => {
  const { lecteur } = monter({ a: 'https://x/a.mp3', b: 'https://x/b.mp3' })
  await lecteur.lire('a')
  lecteur.basculer('a')
  assert.deepEqual(lecteur.etat(), { id: null, statut: null })
  await lecteur.lire('a')
  await lecteur.lire('b')
  assert.deepEqual(lecteur.etat(), { id: 'b', statut: 'joue' })
})

test('sans extrait : statut absent ; fin du son : plus rien ne joue', async () => {
  const { lecteur, audio } = monter({ a: 'https://x/a.mp3' })
  await lecteur.lire('z')
  assert.deepEqual(lecteur.etat(), { id: 'z', statut: 'absent' })
  await lecteur.lire('a')
  audio.finir()
  assert.deepEqual(lecteur.etat(), { id: null, statut: null })
})

test('une demande dépassée ne joue pas', async () => {
  const { lecteur } = monter({ a: 'https://x/a.mp3', b: 'https://x/b.mp3' })
  const premiere = lecteur.lire('a')
  const seconde = lecteur.lire('b')
  await Promise.all([premiere, seconde])
  assert.deepEqual(lecteur.etat(), { id: 'b', statut: 'joue' })
})

test('lien gardé 10 minutes, puis redemandé', async () => {
  const { lecteur, appels, horloge } = monter({ a: 'https://x/a.mp3' })
  await lecteur.lire('a')
  horloge.t = 9 * 60 * 1000
  await lecteur.lire('a')
  assert.equal(appels.length, 1)
  horloge.t = 11 * 60 * 1000
  await lecteur.lire('a')
  assert.equal(appels.length, 2)
})
