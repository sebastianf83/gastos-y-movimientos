const cacheName='gastos-movimientos-demo-publica-organiza1';
const keys=['./','./index.html','./app.css','./app.mjs','./app.mjs?v=organiza1','./engine.mjs','./voice.mjs','./dictation.mjs','./demo.mjs','./manifest.webmanifest','./icon.svg','./icon-192.png','./icon-512.png'].map(path=>new URL(path,self.registration.scope).href);
self.addEventListener('install',e=>e.waitUntil(caches.open(cacheName).then(c=>c.addAll(keys.map(url=>new Request(url,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('fetch',e=>{const u=e.request.url;if(e.request.method!=='GET'||!keys.includes(u)||e.request.headers.has('Authorization'))return;e.respondWith(fetch(e.request,{cache:'no-cache'}).catch(async()=>await (await caches.open(cacheName)).match(u)||Response.error()));});
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
