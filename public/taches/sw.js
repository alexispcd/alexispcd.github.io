// Service worker de Tâches, limité à /taches/ (le Cairn a le sien à la racine).
// Pages : réseau d'abord, la dernière copie hors ligne. Fichiers de build (/assets/,
// noms hachés) et police : cache d'abord, ils ne changent jamais sous le même nom.
// Aucune requête Supabase n'est mise en cache.
const VERSION = 'taches-v2'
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

// Rappels : le serveur envoie { titre, texte, url }.
self.addEventListener('push', (event) => {
  const lire = () => {
    try {
      return event.data ? event.data.json() : {}
    } catch {
      return { texte: event.data ? event.data.text() : '' }
    }
  }
  const donnees = lire()
  event.waitUntil(self.registration.showNotification(donnees.titre || 'Tâches', {
    body: donnees.texte || '',
    icon: '/taches/icons/icon-192.png',
    badge: '/taches/icons/icon-192.png',
    tag: 'taches-rappel',
    data: { url: donnees.url || '/taches/' },
  }))
})

// Toucher la notification ouvre l'app (ou la ramène au premier plan).
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = event.notification.data?.url || '/taches/'
  event.waitUntil((async () => {
    const fenetres = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    const ouverte = fenetres.find((f) => new URL(f.url).pathname.startsWith('/taches/'))
    if (ouverte) return ouverte.focus()
    return self.clients.openWindow(url)
  })())
})

self.addEventListener('message', (event) => {
  if (event.data === 'version') event.source?.postMessage(VERSION)
})
