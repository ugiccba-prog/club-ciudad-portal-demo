const VERSION = 'ccba-portal-v13';
const SHELL = [
  './', './index.html', './styles.css', './app.js', './views.js', './domain.js', './records.js', './platform.js', './data.js', './ui.js', './treasury.js', './club.js', './extras.js', './qr.js', './servicios.js', './servicios-ui.js', './administracion.js', './administracion-ui.js', './operacion.js', './operacion-ui.js',
  './manifest.webmanifest', './assets/escudo-ccba.png', './assets/icon-192.png',
  './assets/icon-512.png', './assets/maskable-512.png'
].map(path => new URL(path, self.registration.scope).href);

self.addEventListener('install', event => {
  event.waitUntil(caches.open(VERSION).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith('ccba-portal-') && key !== VERSION) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const {request} = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  if (request.mode === 'navigate' && request.url.startsWith(self.registration.scope)) {
    event.respondWith(
      fetch(request).then(response => {
        if (response.ok) caches.open(VERSION).then(cache => cache.put(SHELL[1], response.clone()));
        return response;
      }).catch(() => caches.open(VERSION).then(cache => cache.match(SHELL[1])))
    );
    return;
  }
  if (SHELL.includes(request.url)) {
    event.respondWith(
      fetch(request).then(response => {
        if (response.ok) caches.open(VERSION).then(cache => cache.put(request, response.clone()));
        return response;
      }).catch(() => caches.open(VERSION).then(cache => cache.match(request)))
    );
  }
});
