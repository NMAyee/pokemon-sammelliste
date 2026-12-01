// Offline cache: app files cache-first (bump VERSION on every release); fonts, Firebase SDK and lib/ (PDF.js) cached on first use.
// Firestore / auth traffic is not touched.
var VERSION = 'v16';
var FILES = ['./', 'index.html', 'app.js', 'manifest.webmanifest', 'nika-192.png', 'nika-512.png'];
var RUNTIME = /^https:\/\/(fonts\.googleapis\.com|fonts\.gstatic\.com|www\.gstatic\.com\/firebasejs\/)/;

self.addEventListener('install', function(e){
  e.waitUntil(caches.open(VERSION).then(function(c){ return c.addAll(FILES.map(function(f){ return new Request(f, {cache: 'reload'}); })); }).then(function(){ return self.skipWaiting(); }));
});
self.addEventListener('activate', function(e){
  e.waitUntil(caches.keys().then(function(keys){
    return Promise.all(keys.filter(function(k){ return k !== VERSION; }).map(function(k){ return caches.delete(k); }));
  }).then(function(){ return self.clients.claim(); }));
});
self.addEventListener('fetch', function(e){
  var url = e.request.url;
  if (e.request.method !== 'GET') return;
  if (url.indexOf(self.registration.scope) !== 0 && !RUNTIME.test(url)) return;
  e.respondWith(caches.match(e.request, {ignoreSearch: url.indexOf(self.registration.scope) === 0}).then(function(hit){
    return hit || fetch(e.request).then(function(res){
      if (res.ok && (RUNTIME.test(url) || url.indexOf(self.registration.scope + 'lib/') === 0)){
        var copy = res.clone();
        caches.open(VERSION).then(function(c){ c.put(e.request, copy); });
      }
      return res;
    });
  }));
});
