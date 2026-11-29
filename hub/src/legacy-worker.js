// Retire only the previous WFIT worker and its root-scoped Workbox precache.
self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const scope = self.registration.scope;
    if (new URL(scope).pathname !== '/') return;
    await caches.delete(`workbox-precache-v2-${scope}`);
    await self.registration.unregister();
  })());
});
