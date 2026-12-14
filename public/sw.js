/* NEXORA STORE service worker. Naikkan VERSION saat mengubah logika SW. File aset Vite sudah ber-hash, jadi aman di-cache. */
const VERSION = 'nxr-v1';
const SHELL = `${VERSION}-shell`;
const ASSETS = `${VERSION}-assets`;
const PRECACHE = ['/offline.html', '/logo.png', '/icons/icon-192.png', '/icons/icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(PRECACHE)));
  // tidak skipWaiting otomatis: versi baru menunggu sampai pengguna menekan "Perbarui" (form checkout tidak hilang tiba-tiba)
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('message', (e) => { if (e.data === 'SKIP_WAITING') self.skipWaiting(); });

self.addEventListener('fetch', (e) => {
  const req = e.request; const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;                // Firebase, Google Fonts: langsung ke jaringan
  if (url.pathname.startsWith('/.netlify/')) return;                                  // API / Functions / pembayaran: JANGAN di-cache
  if (req.mode === 'navigate') {                                                      // halaman: jaringan dulu, offline → halaman offline
    e.respondWith(fetch(req).catch(() => caches.match('/offline.html')));
    return;
  }
  if (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/icons/') || url.pathname === '/logo.png') {   // aset statis: cache dulu
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(ASSETS).then((c) => c.put(req, copy)); }
      return res;
    })));
  }
});
