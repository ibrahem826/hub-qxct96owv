/* بوابة الدومينات — service worker
   network-first for the app shell and data, cache-first for icons.
   Cache name is tied to the build so a new deploy drops the old cache. */
var VER='2026-12-30ag';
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
                     url.pathname==='/notifications.json' || url.pathname==='/closeouts.json' || url.pathname==='/strength.json';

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
var NURL='/notifications.json', NSTATE='hub-notif-state';
function nStateGet(){ return caches.open(NSTATE).then(function(c){ return c.match('/__lastseen') })
  .then(function(r){ return r?r.text():null }).catch(function(){ return null }) }
function nStateSet(id){ return caches.open(NSTATE).then(function(c){
  return c.put('/__lastseen', new Response(String(id),{headers:{'content-type':'text/plain'}})) }).catch(function(){}) }

function checkNotifications(){
  return fetch(NURL+'?t='+Date.now(),{cache:'no-store'}).then(function(r){ return r.json() }).then(function(j){
    var items=((j&&j.items)||[]).filter(function(i){ return i&&i.id });
    items.sort(function(a,b){ return String(b.ts||'').localeCompare(String(a.ts||'')) });
    if(!items.length) return;
    return nStateGet().then(function(last){
      if(!last) return nStateSet(items[0].id);
      if(last===items[0].id) return;
      var idx=-1;
      for(var i=0;i<items.length;i++){ if(items[i].id===last){ idx=i; break } }
      var fresh = idx>0 ? items.slice(0,idx) : (idx===-1 ? items.slice(0,1) : []);
      fresh=fresh.slice(0,3).reverse();
      var chain=Promise.resolve();
      fresh.forEach(function(it){
        chain=chain.then(function(){
          return self.registration.showNotification(it.title||'تنبيه جديد',{
            body:String(it.body||'').slice(0,180), tag:it.id, lang:'ar', dir:'rtl',
            icon:'/icons/icon-192-v4.png', badge:'/icons/favicon-32-v4.png',
            data:{ url:(it.url&&/^https?:/i.test(it.url))?it.url:'/' } });
        });
      });
      return chain.then(function(){ return nStateSet(items[0].id) });
    });
  }).catch(function(){});
}

self.addEventListener('periodicsync',function(e){ if(e.tag==='hub-notifications') e.waitUntil(checkNotifications()); });
self.addEventListener('sync',function(e){ if(e.tag==='hub-notifications') e.waitUntil(checkNotifications()); });
self.addEventListener('message',function(e){ if(e.data&&e.data.type==='check-notifications') e.waitUntil(checkNotifications()); });
self.addEventListener('notificationclick',function(e){
  e.notification.close();
  var u=(e.notification.data&&e.notification.data.url)||'/';
  e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(function(l){
    for(var i=0;i<l.length;i++){ if(l[i].url.indexOf(self.location.origin)===0){ return l[i].focus() } }
    return clients.openWindow(u);
  }));
});
