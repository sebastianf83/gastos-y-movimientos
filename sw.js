const cacheName='gastos-movimientos-demo-publica-v1';
const keys=['./','./index.html','./app.css','./app.mjs','./engine.mjs','./voice.mjs','./dictation.mjs','./demo.mjs','./manifest.webmanifest','./icon.svg','./icon-192.png','./icon-512.png'].map(path=>new URL(path,self.registration.scope).href);
self.addEventListener('install',e=>e.waitUntil(caches.open(cacheName).then(c=>c.addAll(keys))));
self.addEventListener('fetch',e=>{const u=e.request.url;if(e.request.method!=='GET'||!keys.includes(u)||e.request.headers.has('Authorization'))return;e.respondWith(fetch(e.request).catch(async()=>await caches.match(u)||Response.error()));});
