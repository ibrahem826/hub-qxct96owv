/* بوابة الدومينات — service worker
   network-first for the app shell and data, cache-first for icons.
   Cache name is tied to the build so a new deploy drops the old cache. */
var VER='2026-12-29bq3';
var MCSS="/* ===== stronger motion layer (loaded after the inline styles, so it wins) ===== */\n:root{\n  --m-fast:200ms;\n  --m-mid:460ms;\n  --m-slow:800ms;\n  --m-ease:cubic-bezier(.16,.84,.3,1);\n  --m-gap:65ms;\n  --m-rise:26px;\n}\n@keyframes m-pagein2{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}\n@keyframes m-sheen2{0%{transform:translateX(-130%)}100%{transform:translateX(130%)}}\n\n.view:not([hidden]){animation:m-pagein2 200ms cubic-bezier(.16,.84,.3,1) both}\n\n.m-prep{opacity:0;transform:translateY(26px) scale(.96)}\n.m-in{opacity:1;transform:translateY(0) scale(1);\n  transition:opacity 460ms cubic-bezier(.16,.84,.3,1),transform 460ms cubic-bezier(.16,.84,.3,1)}\n\nbutton{transition:transform 120ms cubic-bezier(.16,.84,.3,1),box-shadow 220ms cubic-bezier(.16,.84,.3,1)}\n\n/* primary buttons get a single soft sheen when hovered */\n.btn-primary,.hero button,.dcard .act button{position:relative;overflow:hidden}\n.btn-primary::after,.hero button::after,.dcard .act button::after{\n  content:\"\";position:absolute;top:0;bottom:0;left:0;width:45%;pointer-events:none;opacity:0;\n  background:linear-gradient(100deg,transparent,rgba(255,255,255,.30),transparent);\n  transform:translateX(-130%)}\n.btn-primary:hover::after,.hero button:hover::after,.dcard .act button:hover::after{\n  opacity:1;animation:m-sheen2 900ms cubic-bezier(.16,.84,.3,1) 1 both}\n\n@media (hover:hover) and (pointer:fine){\n  .dcard,.lrow,.stat{transition:transform 220ms cubic-bezier(.16,.84,.3,1),box-shadow 220ms cubic-bezier(.16,.84,.3,1)}\n  .dcard:hover,.lrow:hover,.stat:hover{transform:translateY(-3px);box-shadow:0 12px 26px rgba(18,35,58,.10)}\n}\n\n@media (prefers-reduced-motion:reduce){\n  .view:not([hidden]){animation:none!important}\n  .m-prep,.m-in{opacity:1!important;transform:none!important;transition:none!important}\n  .btn-primary::after,.hero button::after,.dcard .act button::after{display:none!important}\n  .dcard:hover,.lrow:hover,.stat:hover{transform:none!important;box-shadow:none!important}\n}\n";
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
                     url.pathname==='/notifications.json';

  if(networkFirst){
    e.respondWith(
      fetch(req,{cache:'no-store'}).then(function(r){
        if(r && r.ok && req.mode==='navigate'){ var c=r.clone(); caches.open(CACHE).then(function(x){ x.put('/',c); }); }
        var ct=(r.headers.get('content-type')||'');
        if(r && r.ok && /text\/html/i.test(ct)){
          return r.text().then(function(html){
            if(html.indexOf('id="motion2"')<0){
              html=html.replace('</head>','<style id="motion2">'+MCSS+'</style></head>');
            }
            return new Response(html,{status:r.status,statusText:r.statusText,headers:{'content-type':'text/html; charset=utf-8','cache-control':'no-store'}});
          }).catch(function(){ return r; });
        }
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
