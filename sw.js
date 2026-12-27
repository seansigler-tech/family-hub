// Service worker: lets the app open with no signal. Same-site files only;
// it never touches the database traffic (that has its own offline cache).
// Bump VERSION when you change files so phones pick up the update.
const VERSION = 'v3';
const CACHE = 'familyhub-' + VERSION;
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'css/style.css', 'js/app.js', 'js/config.js', 'js/util.js', 'js/store.js', 'js/state.js', 'js/ui.js',
  'js/screens.js', 'js/firebase-adapter.js', 'js/vendor/firebase.js', 'js/view-home.js', 'js/view-calendar.js', 'js/view-chores.js', 'js/view-lists.js', 'js/view-board.js', 'js/view-settings.js', 'icons/icon-192.png'];

self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
// Network first (so updates show up quickly), cached copy when offline.
self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith(fetch(r).then((res) => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(r, copy)); } return res; })
    .catch(() => caches.match(r).then((m) => m || caches.match('index.html'))));
});
