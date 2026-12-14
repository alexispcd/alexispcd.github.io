// Service worker de Pepettes, limite a /pepettes/.
// Changer VERSION a chaque modification des fichiers de public/pepettes pour renouveler le cache.
// La page vient du build (pepettes/index.html) : elle est gardee sous /pepettes/ a chaque
// ouverture en ligne, et ses fichiers de build (/assets/, noms haches) et la police du
// Cairn (/fonts/) sont gardes a part, d'une version a l'autre. Rien de Supabase.
const VERSION = 'pepettes-v21'
const FONTS = 'pepettes-fonts'
const PAGES = 'pepettes-pages'
const FICHIERS = 'pepettes-fichiers'
const GARDES = [VERSION, FONTS, PAGES, FICHIERS]
const PRECACHE = [
  'manifest.webmanifest',
  'lib/maplibre-gl.js', 'lib/pmtiles.js', 'lib/basemaps.js', 'lib/maplibre-gl.css', 'lib/carte.js',
  'fonts.json', 'map-0.json', 'map-1.json', 'map-2.json',
  'sprites/light.json', 'sprites/light.png', 'sprites/light@2x.json', 'sprites/light@2x.png',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
]

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(VERSION).then((cache) => cache.addAll(PRECACHE)).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('pepettes-') && !GARDES.includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

const fromNetwork = async (request, cacheName) => {
  const response = await fetch(request)
  if (response.ok) {
    const cache = await caches.open(cacheName)
    cache.put(request, response.clone())
  }
  return response
}

const cacheFirst = (request, cacheName) =>
  caches.match(request).then((cached) => cached || fromNetwork(request, cacheName))

// Page : reseau d'abord pour recevoir les mises a jour, derniere copie hors ligne.
const page = async (request) => {
  const cache = await caches.open(PAGES)
  try {
    const response = await fetch(request)
    if (response.ok) cache.put('/pepettes/', response.clone())
    return response
  } catch {
    const copie = await cache.match('/pepettes/')
    if (copie) return copie
    throw new Error('hors ligne')
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)

  // Polices Google : servies du cache, rafraichies en fond.
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(
      caches.match(request).then((cached) => {
        const network = fromNetwork(request, FONTS).catch(() => cached)
        return cached || network
      }),
    )
    return
  }

  if (url.origin !== self.location.origin) return

  if (request.mode === 'navigate') {
    if (url.pathname.startsWith('/pepettes/')) event.respondWith(page(request))
    return
  }

  if (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/fonts/')) {
    event.respondWith(cacheFirst(request, FICHIERS))
    return
  }

  // Le reste de /pepettes/ : cache d'abord.
  if (url.pathname.startsWith('/pepettes/')) event.respondWith(cacheFirst(request, VERSION))
})
