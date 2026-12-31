// The page opens from the phone's own copy, with or without internet. A newer version is fetched whole in the background and used the next time.
// The ear's big files are kept by ear-worker.js in their own store, so a new version of the page never fetches them again.
const C = 'gard-6', F = ['./', 'app.js', 'match.js', 'listen.js', 'words.js', 'names.js', 'export.js', 'ear.js', 'ear-worker.js', 'mic.js', 'ear/ort.mjs', 'fonts/ruqaa.woff2', 'fonts/naskh.woff2', 'manifest.webmanifest', 'icon-180.png', 'icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(F.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('gard-') && x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || /\/ear\/.*\.(bin|wasm|json)$/.test(u.pathname)) return;
  e.respondWith(caches.open(C).then(c => c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
