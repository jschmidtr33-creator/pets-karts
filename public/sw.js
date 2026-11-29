// Rush & Run: guarda el juego en el teléfono para que abra rápido.
// Página principal: siempre busca la versión nueva primero (así nunca queda una versión vieja).
// Archivos con huella (assets/) e imágenes: se sirven desde el teléfono y se actualizan solos.
const C = 'rr-v1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil((async () => { for (const k of await caches.keys()) if (k !== C) await caches.delete(k); await self.clients.claim(); })()));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api') || u.pathname.startsWith('/ws')) return;
  if (e.request.mode === 'navigate' || u.pathname === '/' || u.pathname.endsWith('.html')) {
    e.respondWith(fetch(e.request).then(r => { const cp = r.clone(); caches.open(C).then(c => c.put('/', cp)); return r; }).catch(() => caches.match('/')));
    return;
  }
  if (/^\/(assets|thumbs|icons|arcade)\//.test(u.pathname)) {
    e.respondWith(caches.open(C).then(async c => { const hit = await c.match(e.request); if (hit) return hit; const r = await fetch(e.request); if (r.ok) c.put(e.request, r.clone()); return r; }));
  }
});
