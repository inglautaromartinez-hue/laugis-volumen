const key='laugis-volumen-offline-v4';
const files=['./','./index.html','./engine.js','./vendor/cv.js','./vendor/aruco.js','./photo-geometry.js','./photo.js','./marca-laugis.pdf','./app.js','./style.css','./tour.js','./tutorial-steps.js','./tutorial-portada.jpg','./manifest.webmanifest','./icon180.png','./icon192.png','./icon512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(key).then(c=>c.addAll(files)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('laugis-volumen-offline-')&&k!==key).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||!e.request.url.startsWith(self.registration.scope))return;
 e.respondWith(caches.open(key).then(async c=>(await c.match(e.request))||(e.request.mode==='navigate'?await c.match('./index.html'):null)||fetch(e.request)));});
