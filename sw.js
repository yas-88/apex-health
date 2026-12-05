/* Tareeq offline worker.
   Page: network first, but never waits more than 2 seconds. On a slow signal the saved copy opens right away,
   the fresh copy keeps downloading in the background, and the next open uses it. Offline, the saved copy opens.
   Fonts, icons, libraries: kept in a separate cache that survives app updates, so an update only re-downloads the page.
   Bump VERSION for every app update with tools/bump.py, which also updates APP_VER in index.html and version.json.
   The page checks version.json when it opens, when it comes back to the foreground and every 15 minutes, and reloads itself onto a new version.
   Bump STATIC only when a font, icon or vendor file changes. */
var VERSION = 'tareeq-v75';
var STATIC = 'tareeq-static-1';
var PAGE = ['./', 'index.html', 'manifest.webmanifest'];
var ASSETS = ['fonts/fonts.css',
  'fonts/inter-latin-300-normal.woff2', 'fonts/inter-latin-400-normal.woff2',
  'fonts/inter-latin-500-normal.woff2', 'fonts/inter-latin-600-normal.woff2',
  'fonts/dm-serif-display-latin-400-normal.woff2', 'fonts/dm-serif-display-latin-400-italic.woff2',
  'fonts/noto-naskh-arabic-arabic-400-normal.woff2', 'fonts/noto-naskh-arabic-arabic-500-normal.woff2',
  'fonts/tabler-icons-sub.woff2', 'apple-touch-icon.png', 'bike.jpg', 'icon-192.png', 'icon-512.png', 'vendor/supabase.js', 'vendor/astronomy.min.js'];
var WAIT_MS = 2000;

self.addEventListener('install', function (e) {
  e.waitUntil(Promise.all([
    caches.open(VERSION).then(function (c) { return c.addAll(PAGE); }),
    caches.open(STATIC).then(function (c) {
      return Promise.all(ASSETS.map(function (u) {
        return c.match(u).then(function (hit) { return hit || c.add(u); });
      }));
    })
  ]).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== VERSION && k !== STATIC; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

function savePage(res) {
  if (res && res.ok) { var copy = res.clone(); caches.open(VERSION).then(function (c) { c.put('index.html', copy); }); }
  return res;
}

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return; // Supabase API calls pass straight through
  if (/\/version\.json$/.test(new URL(req.url).pathname)) return; // update check always goes to the network
  if (req.mode === 'navigate') {
    var net = fetch(req, { cache: 'no-store' }).then(function (res) {
      if (!res.ok) return res;
      return res.arrayBuffer().then(function (buf) {   // wait for the whole page, not just the headers
        return savePage(new Response(buf, { status: 200, headers: { 'Content-Type': res.headers.get('Content-Type') || 'text/html; charset=utf-8' } }));
      });
    });
    e.waitUntil(net.catch(function () {}));
    e.respondWith(caches.match('index.html').then(function (saved) {
      if (!saved) return net.catch(function () { return caches.match('./'); });
      var timer = new Promise(function (r) { setTimeout(function () { r(saved); }, WAIT_MS); });
      return Promise.race([net.catch(function () { return saved; }), timer]);
    }));
    return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(function (hit) {
    return hit || fetch(req).then(function (res) {
      if (res.ok) {
        var copy = res.clone(), p = new URL(req.url).pathname;
        var name = /\/(fonts|vendor)\/|\.png$/.test(p) ? STATIC : VERSION;
        caches.open(name).then(function (c) { c.put(req, copy); });
      }
      return res;
    });
  }));
});
