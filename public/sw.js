const CACHE_NAME = 'skssf-calicut-shell-v5';
const BASE = self.location.pathname.replace(/sw\.js$/, '') || '/';
const APP_SHELL = [
  BASE,
  `${BASE}manifest.webmanifest`,
  `${BASE}images/logo.jpg`,
  `${BASE}icons/icon-192.png`,
  `${BASE}icons/icon-512.png`,
  `${BASE}fonts/COOPBL.TTF`,
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL).catch(() => {}))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/uploads/') ||
    url.pathname.startsWith(`${BASE}api/`) ||
    url.pathname.startsWith(`${BASE}uploads/`)
  ) {
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(BASE, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(BASE))
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      const fetchPromise = fetch(request)
        .then((res) => {
          if (
            res.ok &&
            (url.pathname.startsWith(`${BASE}assets/`) ||
              url.pathname.startsWith(`${BASE}images/`) ||
              url.pathname.startsWith(`${BASE}icons/`) ||
              url.pathname.startsWith(`${BASE}fonts/`))
          ) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => cached);
      return cached || fetchPromise;
    })
  );
});
