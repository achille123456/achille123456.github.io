// The previous version of the site kept copies of its pages. This one removes them, then itself.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) =>
  e.waitUntil(
    (async () => {
      for (const name of await caches.keys()) if (name.startsWith('tellurion')) await caches.delete(name);
      await self.registration.unregister();
      for (const c of await clients.matchAll({ type: 'window' })) c.navigate(c.url);
    })(),
  ),
);
