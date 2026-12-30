// Network first, so updates show up right away. The cache is only for opening the app offline.
const NAME = 'ledger-2', FILES = ['./','index.html','app.css','js/app.js','js/calc.js','js/vault.js','js/chart.js','js/bank.js','js/sample.js','manifest.webmanifest','icon-180.png','icon-192.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('ledger-') && n !== NAME).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => { if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(NAME).then(x => x.put(e.request, c)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch:true }))); });
