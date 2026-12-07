// Service worker de Repas, limité à /repas/ (le Cairn a le sien à la racine).
// Pages : réseau d'abord, la dernière copie hors ligne. Fichiers de build (/assets/,
// noms hachés), police et icônes : cache d'abord, ils ne changent jamais sous le même
// nom. Aucune requête Supabase n'est mise en cache ici : les données hors ligne sont
// gardées par l'app elle-même.
const VERSION = 'repas-v1'
const PAGES = 'repas-pages'
const FICHIERS = 'repas-fichiers-3'

self.addEventListener('install', () => self.skipWaiting())

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k.startsWith('repas-') && ![PAGES, FICHIERS].includes(k)).map((k) => caches.delete(k)),
      ))
      .then(() => self.clients.claim()),
  )
})

const reseauDabord = async (request) => {
  const cache = await caches.open(PAGES)
  try {
    const response = await fetch(request)
    if (response.ok) cache.put('/repas/', response.clone())
    return response
  } catch {
    const copie = await cache.match('/repas/')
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
  } else if (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/fonts/') || url.pathname.startsWith('/repas/icons/')) {
    event.respondWith(cacheDabord(request))
  }
})

self.addEventListener('message', (event) => {
  if (event.data === 'version') event.source?.postMessage(VERSION)
})
