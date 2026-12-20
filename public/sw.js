/* Cache only the build's explicit static assets, never API/auth/private responses. */
importScripts(new URL('precache.js', self.location.href).href);
const scope = new URL('./', self.location.href).href;
const prefix = `vphub:${scope}:`;
const cacheName = prefix + self.VPHUB_VERSION;
self.addEventListener('install', event => event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(self.VPHUB_ASSETS.map(path => new URL(path, scope).href)))));
self.addEventListener('message', event => { if (event.data === 'SKIP_WAITING') self.skipWaiting(); });
self.addEventListener('activate', event => event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith(prefix) && key !== cacheName).map(key => caches.delete(key)))).then(() => self.clients.claim())));
self.addEventListener('fetch', event => {
  const request = event.request, url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || !url.href.startsWith(scope)) return;
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.match(new URL('index.html', scope).href, { ignoreVary: true })));
    return;
  }
  // Build assets are invariant. Preview/CDN Vary: Origin must not prevent an offline module load.
  if (self.VPHUB_ASSETS.some(path => new URL(path, scope).href === url.href)) event.respondWith(caches.match(request, { ignoreVary: true }).then(cached => cached || fetch(request)));
});
