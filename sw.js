// Monster Gambit service worker: lets the installed app open offline.
// Game files are network-first, so new versions arrive as soon as you're online.
const CACHE = 'mg-cache-v1';
const CORE = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

const save = (req, res) => {
  if (res && (res.ok || res.type === 'opaque')) {
    const copy = res.clone();
    caches.open(CACHE).then(c => c.put(req, copy));
  }
  return res;
};

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Never cache the visit counter.
  if (url.hostname.endsWith('goatcounter.com') || url.hostname === 'gc.zgo.at') return;

  if (url.origin === self.location.origin) {
    // Network first, fall back to the saved copy when offline.
    e.respondWith(
      fetch(req).then(res => save(req, res)).catch(() =>
        caches.match(req, {ignoreSearch: true}).then(m => m || caches.match('./index.html'))
      )
    );
    return;
  }

  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    // Fonts rarely change: use the saved copy, fetch it the first time.
    e.respondWith(caches.match(req).then(m => m || fetch(req).then(res => save(req, res))));
  }
});
