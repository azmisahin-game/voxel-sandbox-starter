const CACHE_NAME = 'little-realms-shell-v3';
const APP_PREFIX = self.location.pathname.replace(/sw\.js$/, '');
const APP_SHELL = [
  APP_PREFIX,
  `${APP_PREFIX}index.html`,
  `${APP_PREFIX}manifest.webmanifest`,
  `${APP_PREFIX}icons/icon.svg`,
  `${APP_PREFIX}icons/icon-192.png`,
  `${APP_PREFIX}icons/icon-512.png`,
];
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)));
  self.skipWaiting();
});
self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(
    keys.filter((key) => key.startsWith('little-realms-') && key !== CACHE_NAME).map((key) => caches.delete(key)),
  )));
  self.clients.claim();
});
self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      try {
        const fresh = await fetch(request);
        if (fresh.ok) await cache.put(`${APP_PREFIX}index.html`, fresh.clone());
        return fresh;
      } catch {
        return (await cache.match(request)) || cache.match(`${APP_PREFIX}index.html`);
      }
    })());
    return;
  }
  if (url.pathname.startsWith(APP_PREFIX)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(request);
      const network = fetch(request).then((response) => {
        if (response.ok) void cache.put(request, response.clone());
        return response;
      }).catch(() => cached);
      return cached || network;
    })());
  }
});