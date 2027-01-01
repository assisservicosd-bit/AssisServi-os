'use strict';
const OLD_CACHE_PREFIX='catalog-template:'+encodeURIComponent(self.registration.scope)+':';
self.addEventListener('install',event=>{event.waitUntil(self.skipWaiting());});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    const names=await caches.keys();
    await Promise.all(names.filter(name=>name.startsWith(OLD_CACHE_PREFIX)).map(name=>caches.delete(name)));
    if(names.includes('assis-active-theme-images-v1')){
      const themes=await caches.open('assis-active-theme-images-v1');
      const prefix=new URL('./__theme_cache__/',self.registration.scope).href;
      const keys=await themes.keys();
      await Promise.all(keys.filter(key=>key.url.startsWith(prefix)).map(key=>themes.delete(key)));
    }
    await self.clients.claim();
  })());
});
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


self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET')return;
  const url=new URL(request.url);
  if(url.origin!==self.location.origin&&request.destination!=='image')return;
  event.respondWith((async()=>{
    try{return await fetch(request,{cache:'no-store'});}
    catch(error){
      if(request.mode==='navigate')return new Response('<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Sem conexao</title><body style="font:18px Arial;text-align:center;padding:32px"><h1>Vitrine sem conexao</h1><p>Conecte-se a internet para abrir a vitrine.</p><button onclick="location.reload()">Tentar novamente</button></body></html>',{status:503,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}});
      return Response.error();
    }
  })());
});
