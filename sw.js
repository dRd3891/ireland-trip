// Offline support: keep the app files on the phone so it opens with no signal.
// Trip data and ticket images live in the phone's own storage (IndexedDB), not here.
const CACHE = 'ireland-trip-v15';
const FILES = [
  './', './index.html', './manifest.json', './icon-192.png', './icon-512.png', './apple-touch-icon.png',
  './fonts/atkinson-400.woff2', './fonts/atkinson-700.woff2', './fonts/sourceserif-600.woff2', './fonts/uncial.woff2',
  './photos/glendalough.jpg', './photos/knock.jpg', './photos/croagh-patrick.jpg', './photos/lough-derg.jpg',
  './photos/armagh.jpg', './photos/clonmacnoise.jpg', './photos/kildare.jpg', './photos/cashel.jpg',
  './photos/holy-cross.jpg', './photos/skellig.jpg', './photos/galway.jpg', './photos/dublin.jpg',
];

self.addEventListener('install', (e) => {
  // Each file is cached on its own, so one missing photo never stops the app from working offline.
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => Promise.all(FILES.map((f) => c.add(f).catch(() => null))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// The page itself: fresh from the internet when there is signal (so updates show at once),
// the saved copy when there is none or the signal is too slow (3 seconds).
function pageFirst(req) {
  const saved = () => caches.match(req, { ignoreSearch: true }).then((hit) => hit || caches.match('./index.html'));
  const fresh = fetch(req).then((res) => {
    if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put('./index.html', copy)); }
    return res;
  });
  const slow = new Promise((resolve) => setTimeout(resolve, 3000)).then(saved);
  return Promise.race([fresh.catch(saved), slow.then((hit) => hit || fresh)]);
}

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  if (e.request.mode === 'navigate') { e.respondWith(pageFirst(e.request)); return; }
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then((hit) => {
      const net = fetch(e.request)
        .then((res) => {
          if (res && res.ok && new URL(e.request.url).origin === location.origin) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(e.request, copy));
          }
          return res;
        })
        .catch(() => hit);
      return hit || net; // cached copy first (works offline); refresh in background
    })
  );
});
