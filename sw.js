const CACHE='twilight-v22';
const FILES=['./','./index.html','./manifest.webmanifest','./icon.svg','./icon-192.png',
  ...['style.css','campaign.js','arsenal.js','engine.js','combat.js','camp.js','model.js','landscape.js','paint.js','ui.js'].map(f=>'./'+f+'?v=22'),
  ...[0,1,2,3,4,5,6,7,8,'pilgrims','bridge','sky'].map(f=>'./art/'+f+'.webp')];
self.addEventListener('install',e=>e.waitUntil(
  caches.open(CACHE).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting())
));
self.addEventListener('activate',e=>e.waitUntil(
  caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE&&k.startsWith('twilight-')).map(k=>caches.delete(k)))).then(()=>self.clients.claim())
));
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||!e.request.url.startsWith(self.registration.scope))return;
  if(e.request.mode==='navigate'){
    e.respondWith(fetch(e.request,{cache:'no-store'}).then(r=>{
      if(!r.ok)throw Error('offline');
      return r;
    }).catch(()=>caches.match('./index.html')));
  }else e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request)));
});
