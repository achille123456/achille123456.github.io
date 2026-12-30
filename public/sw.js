// Fingerprinted assets come from the cache; pages come from the network, and from the cache when offline.
const CACHE = 'tellurion-3',
  MAX = 80;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) =>
  e.waitUntil(
    (async () => {
      for (const name of await caches.keys()) if (name !== CACHE) await caches.delete(name);
      await clients.claim();
    })(),
  ),
);

// Stored by path: a query string must not create a new copy of the same page.
async function keep(path, answer) {
  if (!answer.ok || answer.redirected || answer.type !== 'basic') return;
  const cache = await caches.open(CACHE);
  await cache.put(path, answer);
  const all = await cache.keys();
  for (const old of all.slice(0, Math.max(0, all.length - MAX))) await cache.delete(old);
}

self.addEventListener('fetch', (e) => {
  const { pathname: path, origin } = new URL(e.request.url);
  if (e.request.method !== 'GET' || origin !== location.origin || path.startsWith('/api/')) return;
  const load = async () => {
    const r = await fetch(e.request);
    e.waitUntil(keep(path, r.clone()).catch(() => {}));
    return r;
  };
  if (/^\/a\/|^\/data\/(atlas|cities|night)\./.test(path))
    e.respondWith(caches.match(path).then((hit) => hit ?? load()));
  else if (e.request.mode === 'navigate')
    e.respondWith(
      load().catch(async () => (await caches.match(path)) ?? (await caches.match('/')) ?? Response.error()),
    );
});
