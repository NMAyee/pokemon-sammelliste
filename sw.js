// Offline cache: app files cache-first (bump VERSION on every release); fonts, Firebase SDK and lib/ (PDF.js, QR-Code) cached on first use.
// Firestore / auth traffic is not touched.
var VERSION = 'v138';
var FILES = ['./', 'index.html', 'app.js', 'manifest.webmanifest', 'nika-192.png', 'nika-512.png'];
var DUE = 'nika-due';   // due to-dos mirrored by app.js + already notified ones
var RUNTIME = /^https:\/\/(fonts\.googleapis\.com|fonts\.gstatic\.com|www\.gstatic\.com\/firebasejs\/)/;

self.addEventListener('install', function(e){
  e.waitUntil(caches.open(VERSION).then(function(c){ return c.addAll(FILES.map(function(f){ return new Request(f, {cache: 'reload'}); })); }).then(function(){ return self.skipWaiting(); }));
});
self.addEventListener('activate', function(e){
  e.waitUntil(caches.keys().then(function(keys){
    return Promise.all(keys.filter(function(k){ return k !== VERSION && k !== DUE; }).map(function(k){ return caches.delete(k); }));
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

// Reminders: periodic background sync (installed app, Chrome decides when) or "Jetzt prüfen" (message, always reports).
function day(d){ var p = function(x){ return (x < 10 ? '0' : '') + x; }; return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); }
function readJson(c, k){ return c.match(k).then(function(r){ return r ? r.json() : null; }).catch(function(){ return null; }); }
function checkDue(force){
  return caches.open(DUE).then(function(c){
    return Promise.all([readJson(c, 'due.json'), readJson(c, 'notified.json')]).then(function(r){
      var t = day(new Date()), sent = r[1] || {}, due = (r[0] || []).filter(function(x){ return x.due <= t; });
      var fresh = due.filter(function(x){ return force || sent[x.l + '|' + x.n + '|' + x.due] !== t; });
      if (!fresh.length){
        return force ? self.registration.showNotification('Nika-Liste', {body: 'Keine fälligen To-dos.', tag: 'nika-due', icon: 'nika-192.png'}) : null;
      }
      fresh.forEach(function(x){ sent[x.l + '|' + x.n + '|' + x.due] = t; });
      var names = due.map(function(x){ return x.n + (x.due < t ? ' (überfällig)' : x.t ? ' (' + x.t + ')' : ''); });
      return self.registration.showNotification(due.length === 1 ? '1 To-do fällig' : due.length + ' To-dos fällig', {
        body: names.slice(0, 5).join(', ') + (names.length > 5 ? ' …' : ''), tag: 'nika-due', renotify: true, icon: 'nika-192.png', badge: 'nika-192.png'
      }).then(function(){ return c.put('notified.json', new Response(JSON.stringify(sent))); });
    });
  }).catch(function(){});
}
self.addEventListener('periodicsync', function(e){ if (e.tag === 'due-check') e.waitUntil(checkDue(false)); });
self.addEventListener('message', function(e){ if (e.data === 'due-check') e.waitUntil(checkDue(true)); });
self.addEventListener('notificationclick', function(e){
  e.notification.close();
  e.waitUntil(self.clients.matchAll({type: 'window', includeUncontrolled: true}).then(function(cs){
    return cs.length ? cs[0].focus() : self.clients.openWindow(self.registration.scope);
  }));
});
