'use strict';

const CACHE_PREFIX = 'catalog-template:' + encodeURIComponent(self.registration.scope) + ':';
const CACHE_NAME = CACHE_PREFIX + 'v31';
const CORE_FILES = [
  './',
  './index.html',
  './styles.css?v=300',
  './settings.css?v=274',
  './app.js?v=catalogo-v283',
  './icon.ico',
  './QRCOD.png',
  './entrega.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => Promise.all(CORE_FILES.map(url => cache.add(url).catch(() => null))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(names => Promise.all(names.filter(name => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME).map(name => caches.delete(name))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const requestUrl = new URL(request.url);
  if (
    requestUrl.hostname === 'google.com' ||
    requestUrl.hostname.endsWith('.google.com') ||
    requestUrl.hostname === 'googleusercontent.com' ||
    requestUrl.hostname.endsWith('.googleusercontent.com')
  ) return;

  const sameOrigin = requestUrl.origin === self.location.origin;
  const cacheableImage = request.destination === 'image';
  if (!sameOrigin && !cacheableImage) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then(response => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then(cache => {
              cache.put('./index.html', copy.clone());
              cache.put('./', copy);
            });
          }
          return response;
        })
        .catch(async () => {
          const cache = await caches.open(CACHE_NAME);
          return (await cache.match('./index.html')) || (await cache.match('./')) || (await cache.match(request, { ignoreSearch: true }));
        })
    );
    return;
  }

  event.respondWith(
    caches.open(CACHE_NAME).then(async cache => {
      const cached = (await cache.match(request)) || (await cache.match(request, { ignoreSearch: true }));
      if (cached) return cached;
      try {
        const response = await fetch(request);
        if (response && (response.ok || response.type === 'opaque')) {
          cache.put(request, response.clone());
        }
        return response;
      } catch (error) {
        return new Response('', { status: 504, statusText: 'Offline' });
      }
    })
  );
});
