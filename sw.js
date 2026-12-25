// Offline support for the hosted build. tools/deploy.sh stamps VERSION on every deploy,
// so each new build gets a fresh cache and the old one is dropped.
const VERSION = '25b68dc-202612251250';
const CACHE = 'obsidian-rite-' + VERSION;
// The art, the music and the sounds (some 37 MB) have a cache of their own, named by its fingerprint, so that a new build of the game does not fetch it again.
const ART = 'obsidian-rite-art-c0d2295cbf';
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png'];

self.addEventListener('install', e => {
  // cache: 'reload' skips the browser's own cache, so a new build never stores an old file.
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('obsidian-rite-') && k !== CACHE && k !== ART).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // The game page: always ask GitHub whether it changed (no-cache), fall back to the saved copy offline.
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req, { cache: 'no-cache' }).then(r => { const c = r.clone(); caches.open(CACHE).then(k => k.put('index.html', c)); return r; })
      .catch(() => caches.match('index.html')));
    return;
  }
  // The art: saved as the game asks for it, and kept until a picture changes. The game carries on with its simple drawings where it is missing.
  if (url.origin === location.origin && url.pathname.includes('/art/')) {
    e.respondWith(caches.open(ART).then(k => k.match(req).then(hit => hit || fetch(req, { cache: 'no-cache' }).then(r => {
      if (r.ok) k.put(req, r.clone()).catch(() => {});
      return r;
    }))));
    return;
  }
  // Fonts and the app's own files: cache first, fill the cache on first use.
  if (url.origin === location.origin || /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => {
      if (r.ok || r.type === 'opaque') { const c = r.clone(); caches.open(CACHE).then(k => k.put(req, c)); }
      return r;
    })));
  }
});
