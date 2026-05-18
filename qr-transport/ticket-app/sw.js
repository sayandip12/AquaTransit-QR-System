const CACHE = 'aqt-ticket-v2';
// Only cache assets within the service worker scope (ticket-app/).
// Shared assets (../shared/*) are outside SW scope and fetched from network.
const ASSETS = [
  './',
  './index.html',
  './js/app.js',
  './manifest.webmanifest',
  './icon-192.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then((c) => {
      // Use individual adds with error handling so one failure doesn't block all
      return Promise.allSettled(ASSETS.map(url => c.add(url)));
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  // Clean up old caches
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  // Network-first for Firebase / CDN, cache-first for local assets
  const url = new URL(e.request.url);
  const isLocal = url.origin === self.location.origin;
  if (!isLocal) {
    // CDN/Firebase: network only
    return;
  }
  e.respondWith(
    caches.match(e.request).then((cached) => cached || fetch(e.request).catch(() => cached))
  );
});
