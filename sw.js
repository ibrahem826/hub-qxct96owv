/* بوابة الدومينات — service worker
   network-first for the app shell and data, cache-first for icons.
   Cache name is tied to the build so a new deploy drops the old cache. */
var VER='2026-12-29ar';
var CACHE='hub-'+VER;
var STATIC=['/manifest.json','/icons/icon-192-v4.png','/icons/icon-512-v4.png','/icons/icon-maskable-512-v4.png'];

self.addEventListener('install',function(e){
  e.waitUntil(caches.open(CACHE).then(function(c){ return c.addAll(STATIC).catch(function(){}); }).then(function(){ return self.skipWaiting(); }));
});

self.addEventListener('activate',function(e){
  e.waitUntil(caches.keys().then(function(keys){
    return Promise.all(keys.filter(function(k){ return k!==CACHE; }).map(function(k){ return caches.delete(k); }));
  }).then(function(){ return self.clients.claim(); }));
});

self.addEventListener('fetch',function(e){
  var req=e.request;
  if(req.method!=='GET') return;
  var url=new URL(req.url);
  if(url.origin!==self.location.origin) return;

  var networkFirst = req.mode==='navigate' || url.pathname==='/' || /\.html$/.test(url.pathname) ||
                     url.pathname==='/hub-data.js' || url.pathname==='/build.json' || url.pathname==='/manifest.json';

  if(networkFirst){
    e.respondWith(
      fetch(req,{cache:'no-store'}).then(function(r){
        if(r && r.ok && req.mode==='navigate'){ var c=r.clone(); caches.open(CACHE).then(function(x){ x.put('/',c); }); }
        return r;
      }).catch(function(){
        return caches.match(req).then(function(m){ return m || caches.match('/'); });
      })
    );
    return;
  }

  e.respondWith(
    caches.match(req).then(function(m){
      if(m) return m;
      return fetch(req).then(function(r){
        if(r && r.ok){ var c=r.clone(); caches.open(CACHE).then(function(x){ x.put(req,c); }); }
        return r;
      });
    })
  );
});
