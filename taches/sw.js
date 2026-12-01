// Service worker de Tâches, limité à /taches/ (le Cairn a le sien à la racine).
// Pages : réseau d'abord, la dernière copie hors ligne. Fichiers de build (/assets/,
// noms hachés) et police : cache d'abord, ils ne changent jamais sous le même nom.
// Aucune requête Supabase n'est mise en cache.
const VERSION = 'taches-v1'
const PAGES = 'taches-pages'
const FICHIERS = 'taches-fichiers'

self.addEventListener('install', () => self.skipWaiting())

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k.startsWith('taches-') && ![PAGES, FICHIERS].includes(k)).map((k) => caches.delete(k)),
      ))
      .then(() => self.clients.claim()),
  )
})

const reseauDabord = async (request) => {
  const cache = await caches.open(PAGES)
  try {
    const response = await fetch(request)
    if (response.ok) cache.put('/taches/', response.clone())
    return response
  } catch {
    const copie = await cache.match('/taches/')
    if (copie) return copie
    throw new Error('hors ligne')
  }
}

const cacheDabord = async (request) => {
  const cache = await caches.open(FICHIERS)
  const copie = await cache.match(request)
  if (copie) return copie
  const response = await fetch(request)
  if (response.ok) cache.put(request, response.clone())
  return response
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  if (request.mode === 'navigate') {
    event.respondWith(reseauDabord(request))
  } else if (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/fonts/') || url.pathname.startsWith('/taches/icons/')) {
    event.respondWith(cacheDabord(request))
  }
})

self.addEventListener('message', (event) => {
  if (event.data === 'version') event.source?.postMessage(VERSION)
})
