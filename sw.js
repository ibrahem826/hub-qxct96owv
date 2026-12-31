/* دكتور دومين — service worker
   network-first for the app shell and data, cache-first for icons.
   Cache name is tied to the build so a new deploy drops the old cache. */
var VER='2027-01-01a';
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
                     url.pathname==='/hub-data.js' || url.pathname==='/build.json' || url.pathname==='/manifest.json' ||
                     url.pathname==='/strength.json' || url.pathname==='/stats.json' || url.pathname==='/buyers.js' || url.pathname==='/watchlist.json' || url.pathname==='/status-inject.js';
  /* notifications.json and closeouts.json are gone on purpose: that data now lives inside the
     encrypted bundle, and nothing here should ever cache or fetch it. */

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

/* ---------- notifications ---------- */
/* the list is private (it carries company names and Ask/Floor), so the unlocked page sends
   the fresh items here; the worker never fetches a notification file on its own. */
self.addEventListener('message',function(e){
  var d=e.data||{};
  if(d.type!=='show-notifs' || !Array.isArray(d.items)) return;
  var items=d.items.slice(0,3);
  e.waitUntil(Promise.all(items.map(function(it){
    return self.registration.showNotification(it.title||'تنبيه جديد',{
      body:String(it.body||'').slice(0,180), tag:it.id, lang:'ar', dir:'rtl',
      icon:'/icons/icon-192-v4.png', badge:'/icons/favicon-32-v4.png',
      data:{ url:(it.url&&/^https?:/i.test(it.url))?it.url:'/' } });
  })).catch(function(){}));
});
self.addEventListener('notificationclick',function(e){
  e.notification.close();
  var u=(e.notification.data&&e.notification.data.url)||'/';
  e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(function(l){
    for(var i=0;i<l.length;i++){ if(l[i].url.indexOf(self.location.origin)===0){ return l[i].focus() } }
    return clients.openWindow(u);
  }));
});
