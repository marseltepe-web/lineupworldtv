// LINEUP WORLD TV service worker: uygulama kabuğunu önbelleğe alır; kanal kataloğunu önce önbellekten verip arka planda tazeler.
const SHELL = 'lwtv-shell-v23', DATA = 'lwtv-data-v4';
const FILES = ['./', 'index.html', 'style.css', 'app.html', 'm.css', 'm.js', 'tv.html', 'tv.css', 'tv.js', 'config.js', 'custom-channels.js', 'i18n.js', 'app.js', 'globe.js', 'globe-data.js',
  'lib/hls.min.js', 'lib/d3-array.min.js', 'lib/d3-geo.min.js', 'lib/topojson-client.min.js',
  'favicon.png', 'logo-mark.png', 'icon-192.png', 'icon-512.png', 'manifest.webmanifest', 'logo.svg'];
self.addEventListener('install', e => { e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))); self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => ![SHELL, DATA].includes(k)).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  if (url.pathname.endsWith('/catalog.js')) {
    e.respondWith(caches.open(DATA).then(async c => {
      const hit = await c.match(e.request, { ignoreSearch: true });
      const net = fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }).catch(() => hit);
      return hit || net;
    }));
    return;
  }
  // kabuk: önce ağ (güncel sürüm), olmazsa önbellek
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) { const copy = r.clone(); caches.open(SHELL).then(c => c.put(e.request, copy)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
