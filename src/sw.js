// The build prepends the release hash and asset digests.
const scope = self.registration.scope;
const cachePrefix = `spider-solitaire:${scope}:`;
const cacheName = cachePrefix + version;
const index = new URL('index.html', scope).href;
const files = new Set(assets.map(([path]) => new URL(path, scope).href));

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    // Only install once every asset matches this release, even if a CDN still has older files.
    const responses = await Promise.all(assets.map(async ([path, integrity]) => {
      const key = new URL(path, scope);
      const url = new URL(key);
      url.searchParams.set('release', version);
      const response = await fetch(url, { cache: 'reload', integrity, redirect: 'error' });
      if (!response.ok) throw new Error(`Could not cache ${path}`);
      return [key, response];
    }));
    await Promise.all(responses.map(([key, response]) => cache.put(key, response)));
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(cachePrefix) && key !== cacheName).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', event => {
  if (event.data === 'activate-update') event.waitUntil(self.skipWaiting());
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  url.search = '';
  const key = event.request.mode === 'navigate' && url.href === scope ? index : url.href;
  if (files.has(key)) {
    event.respondWith(caches.open(cacheName).then(async cache => await cache.match(key) ?? fetch(event.request)));
  }
});
