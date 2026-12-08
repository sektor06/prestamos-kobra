// Service worker mínimo: hace que la app sea instalable ("Agregar a pantalla de inicio").
// Todavía no cachea datos para trabajo offline completo — eso es la próxima fase.
const CACHE_NAME = 'kobra-app-v2'
// Rutas relativas al lugar donde está el service worker (sirve en / y en /prestamos-kobra/)
const ARCHIVOS_BASICOS = ['./', 'manifest.json', 'icon-192.png', 'icon-512.png']

self.addEventListener('install', (evento) => {
  evento.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ARCHIVOS_BASICOS))
  )
  self.skipWaiting()
})

self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches.keys().then((nombres) =>
      Promise.all(nombres.filter((n) => n !== CACHE_NAME).map((n) => caches.delete(n)))
    )
  )
  self.clients.claim()
})

self.addEventListener('fetch', (evento) => {
  // Estrategia simple: intenta la red primero, si falla usa el caché.
  evento.respondWith(
    fetch(evento.request).catch(() => caches.match(evento.request))
  )
})
