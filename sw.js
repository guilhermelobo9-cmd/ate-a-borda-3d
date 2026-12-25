// Service Worker auto-limpante em localhost (evita cache preso durante testes) e network-first em produção
const CACHE_NAME = 'ate-a-borda-3d-v5';

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
      .then(() => {
        if (self.location.hostname === 'localhost' || self.location.hostname === '127.0.0.1') {
          return self.registration.unregister();
        }
      })
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  if (self.location.hostname === 'localhost' || self.location.hostname === '127.0.0.1') {
    return; // Deixa o navegador buscar direto do servidor local sem cache
  }
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        if (res && res.status === 200 && res.type === 'basic') {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(e.request, clone));
        }
        return res;
      })
      .catch(() => caches.match(e.request))
  );
});
