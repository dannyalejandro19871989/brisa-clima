/* Brisa Service Worker v3 — Offline-first shell + SWR para clima, radio y noticias */
const SHELL_CACHE = 'brisa-shell-v3';
const DATA_CACHE = 'brisa-data-v3';
const SHELL_ASSETS = ['./', './index.html', './styles.css', './app.js', './manifest.json'];
const API_HOSTS = new Set([
  'api.open-meteo.com',
  'geocoding-api.open-meteo.com',
  'api.met.no',
  'wttr.in',
  'de1.api.radio-browser.info',
  'ok.surf',
  'api.rss2json.com',
  'hn.algolia.com',
  'api.spaceflightnewsapi.net'
]);

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) => cache.addAll(SHELL_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== SHELL_CACHE && key !== DATA_CACHE)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Never intercept live audio streams
  if (request.destination === 'audio') return;

  // Weather, geocoding, radio-browser & news APIs: SWR
  if (API_HOSTS.has(url.hostname)) {
    event.respondWith(
      caches.open(DATA_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        const networkPromise = fetch(request)
          .then(async (response) => {
            if (response.ok) {
              const clone = response.clone();
              try {
                const payload = await clone.json();
                if (!payload.error && payload.status !== 'error') {
                  cache.put(request, response.clone());
                }
              } catch {
                // Ignore malformed payloads
              }
            }
            return response;
          })
          .catch(() => cached);

        return cached || networkPromise;
      })
    );
    return;
  }

  // Same-origin shell: Cache-First with background refresh
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.match(request).then((cached) => {
        const fetchPromise = fetch(request)
          .then((response) => {
            if (response.ok) {
              caches.open(SHELL_CACHE).then((cache) => cache.put(request, response.clone()));
            }
            return response;
          })
          .catch(() => cached);
        return cached || fetchPromise;
      })
    );
  }
});
