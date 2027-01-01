'use strict';

const CACHE_PREFIX = 'catalog-template:' + encodeURIComponent(self.registration.scope) + ':';
const CACHE_NAME = CACHE_PREFIX + 'v48';
const CORE_FILES = [
  './',
  './index.html',
  './styles.css?v=300',
  './settings.css?v=276',
  './catalogo-capa.jpg',
  './catalogo-inicial.js?v=2',
  './app.js?v=catalogo-v407',
  './icon.ico',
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

// Recebe mensagens enviadas pelo serviço Web Push associado à inscrição do
// navegador. O payload pode conter title, body, icon, badge, tag e url.
self.addEventListener('push', event => {
  let payload = {};
  if (event.data) {
    try {
      payload = event.data.json();
    } catch (error) {
      payload = { body: event.data.text() };
    }
  }
  const title = typeof payload.title === 'string' && payload.title.trim()
    ? payload.title.trim()
    : 'Assis Serviços Digitais';
  const options = {
    body: typeof payload.body === 'string' ? payload.body : 'Há uma novidade na vitrine.',
    icon: typeof payload.icon === 'string' ? payload.icon : './icon.ico',
    badge: typeof payload.badge === 'string' ? payload.badge : './icon.ico',
    tag: typeof payload.tag === 'string' ? payload.tag : 'assis-notification',
    data: { url: typeof payload.url === 'string' ? payload.url : './' },
    renotify: Boolean(payload.renotify)
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const requestedUrl = event.notification.data && event.notification.data.url;
  let targetUrl = self.registration.scope;
  if (typeof requestedUrl === 'string') {
    try {
      const parsed = new URL(requestedUrl, self.registration.scope);
      if (parsed.origin === self.location.origin && parsed.href.startsWith(self.registration.scope)) {
        targetUrl = parsed.href;
      }
    } catch (error) {
      // Use the app home page when a payload contains a malformed URL.
    }
  }
  event.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(windowClients => {
    for (const client of windowClients) {
      if (client.url.startsWith(self.registration.scope) && 'focus' in client) {
        return client.navigate(targetUrl).then(() => client.focus());
      }
    }
    return clients.openWindow(targetUrl);
  }));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(names => Promise.all(names.filter(name => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME).map(name => caches.delete(name)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const requestUrl = new URL(request.url);
  if (requestUrl.hostname === 'google.com' || requestUrl.hostname.endsWith('.google.com') || requestUrl.hostname === 'googleusercontent.com' || requestUrl.hostname.endsWith('.googleusercontent.com')) return;
  const sameOrigin = requestUrl.origin === self.location.origin;
  const cacheableImage = request.destination === 'image';
  if (!sameOrigin && !cacheableImage) return;
  if (request.mode === 'navigate') {
    const network = fetch(request).then(response => {
      if (response.ok) {
        const copy = response.clone();
        caches.open(CACHE_NAME).then(cache => Promise.all([cache.put('./index.html', copy.clone()), cache.put('./', copy)]));
      }
      return response;
    });
    event.respondWith(network.catch(async () => {
      const cache = await caches.open(CACHE_NAME);
      return (await cache.match('./index.html')) || (await cache.match('./')) || (await cache.match(request, {ignoreSearch:true}));
    }));
    return;
  }
  event.respondWith(caches.open(CACHE_NAME).then(async cache => {
    const cached = (await cache.match(request)) || (await cache.match(request, {ignoreSearch:true}));
    if (cached) return cached;
    try {
      const response = await fetch(request);
      if (response.ok || response.type === 'opaque') cache.put(request, response.clone());
      return response;
    } catch (error) {
      return new Response('', {status: 504, statusText: 'Offline'});
    }
  }));
});
