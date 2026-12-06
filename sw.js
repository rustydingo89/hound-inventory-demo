/* Inventory Hound demo - offline cache. Everything the demo needs is in this folder; nothing is fetched from anywhere else.
   Bump CACHE on every release: the browser sees the changed sw.js, installs the new file set in one go, and the page
   offers a "Reload" once the new version has taken over. Cached files are served first, so the demo works offline. */
const CACHE = 'hound-demo-v0.2.0';
const FILES = ["./", "./app.css", "./app.js", "./apple-touch-icon.png", "./brand/apple-touch-icon.png", "./brand/dingo-mark.svg", "./brand/favicon.ico", "./brand/favicon.svg", "./brand/icon-192.png", "./brand/icon-512.png", "./brand/icon-maskable-512.png", "./brand/wordmark-light.svg", "./brand/wordmark.svg", "./data/changes.json", "./data/core.json", "./data/dchanges.json", "./data/deals.json", "./data/products.json", "./demo-api.js", "./demo.css", "./favicon.ico", "./icon.svg", "./index.html", "./lib.js", "./manifest.webmanifest", "./orders.js", "./settings.js"];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, {cache: 'reload'})))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('hound-demo-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(caches.match(e.request, {ignoreSearch: true}).then(r => r || fetch(e.request).catch(() => e.request.mode === 'navigate' ? caches.match('./index.html') : Response.error())));
});
