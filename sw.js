// Service worker: az app fájljait a telefonon tárolja, így térerő nélkül is azonnal indul.
// Új kiadásnál a VERZIO változik, a telefon a következő indításkor frissít.
const VERZIO = 'kv-1.0.3';
const FAJLOK = ['./', 'index.html', 'styles.css', 'app.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERZIO).then((c) => c.addAll(FAJLOK.map((u) => new Request(u, { cache: 'reload' }))))   // mindig a szerverről, nem a böngésző gyorsítótárából
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== VERZIO).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;   // a szinkron hívásokat nem érinti
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || fetch(e.request)));
});
