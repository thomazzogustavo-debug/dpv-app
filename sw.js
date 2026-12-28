/* DPV service worker — network-first: online sempre busca a versão nova; cache só p/ offline. */
const CACHE = 'dpv-app-v46b';
const ASSETS = ['./', 'index.html', 'styles.css', 'app.js', 'dpv-core.js', 'dpv-auth.js',
  'sync-adapter.js', 'dpv-pdf.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon.svg'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => Promise.allSettled(ASSETS.map(a => c.add(new Request(a, { cache: 'reload' })))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim())
    .then(() => self.clients.matchAll({ type: 'window' }))
    .then(cs => cs.forEach(c => c.postMessage({ type: 'DPV_SW_ATIVADO', cache: CACHE }))));
});
self.addEventListener('message', e => {
  if (e.data && e.data.type === 'DPV_SKIP_WAITING') self.skipWaiting();
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return;
  /* Network-first (sem cache HTTP): atualização publicada aparece ao reabrir/recarregar.
     Offline, cai para a cópia salva. */
  e.respondWith(fetch(new Request(e.request, { cache: 'no-store' })).then(res => {
      if (res && res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, copy));
      }
      return res;
    }).catch(async () => {
      const hit = await caches.match(e.request, { ignoreSearch: true });
      return hit || caches.match('index.html', { ignoreSearch: true });
    }));
});
