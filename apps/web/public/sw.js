/* Service Worker de FinVault.
 *
 * Estrategia:
 *  - Navegaciones (HTML): network-first con fallback a caché (la app funciona
 *    aunque se caiga el internet, mostrando la última versión vista).
 *  - Estáticos (_next/static, imágenes): stale-while-revalidate.
 *  Nunca cacheamos peticiones a la API (datos en tiempo real / autenticados).
 */
const CACHE = 'finvault-v1';
const APP_SHELL = ['/', '/offline'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(APP_SHELL).catch(() => undefined)),
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))),
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  // No interceptamos llamadas a la API ni websockets.
  if (url.pathname.startsWith('/api') || url.pathname.startsWith('/socket.io')) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((res) => {
          const copy = res.clone();
          void caches.open(CACHE).then((c) => c.put(request, copy));
          return res;
        })
        .catch(() => caches.match(request).then((c) => c ?? caches.match('/offline'))),
    );
    return;
  }

  if (url.pathname.startsWith('/_next/static') || request.destination === 'image') {
    event.respondWith(
      caches.match(request).then((cached) => {
        const network = fetch(request).then((res) => {
          const copy = res.clone();
          void caches.open(CACHE).then((c) => c.put(request, copy));
          return res;
        });
        return cached ?? network;
      }),
    );
  }
});
