const CACHE_VERSION = 'sarga-kurye-v4';
const TILE_CACHE = 'sarga-map-tiles-v1';
const APP_SHELL = ['./', './index.html', './sarga-bridge.js'];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then(cache => cache.addAll(APP_SHELL).catch(() => {}))
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(k => k !== CACHE_VERSION && k !== TILE_CACHE)
          .map(k => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = req.url;

  if (url.includes('tile.openstreetmap.org') || url.includes('basemaps.cartocdn.com')) {
    event.respondWith(
      caches.open(TILE_CACHE).then(cache =>
        cache.match(req).then(cached => {
          if (cached) return cached;
          return fetch(req).then(netRes => {
            if (netRes && netRes.ok) cache.put(req, netRes.clone());
            return netRes;
          }).catch(() => new Response('', { status: 404 }));
        })
      )
    );
    return;
  }

  event.respondWith(
    fetch(req)
      .then(netRes => {
        if (netRes && netRes.ok && (url.startsWith(self.location.origin) || url.includes('cdn.jsdelivr.net'))) {
          const copy = netRes.clone();
          caches.open(CACHE_VERSION).then(c => c.put(req, copy)).catch(() => {});
        }
        return netRes;
      })
      .catch(() => caches.match(req))
  );
});
