const files = __MANIFEST__;
const scope = self.registration.scope;
const prefix = 'chesscape:' + scope + ':';
const current = prefix + '__VERSION__';
const urls = new Map(files.map(([path, digest]) => [new URL(path, scope).href, digest]));

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(current);
    try {
      await cache.addAll([...urls.keys()].map(verifiedRequest));
    } catch (error) {
      await caches.delete(current);
      throw error;
    }
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith(prefix) && name !== current) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const requested = new URL(event.request.url);
  requested.hash = '';
  const url = requested.href === scope && event.request.mode === 'navigate'
    ? new URL('index.html', scope).href : requested.href;
  if (urls.has(url)) event.respondWith(caches.open(current).then(async cache =>
    await cache.match(url) || restore(cache,url)));
});

function verifiedRequest(url) {
  return new Request(url, {integrity:urls.get(url), cache:'reload', redirect:'error'});
}

async function restore(cache, url) {
  const response = await fetch(verifiedRequest(url));
  if (!response.ok) throw Error('Asset unavailable');
  await cache.put(url,response.clone());
  return response;
}

self.addEventListener('message', event => {
  if (event.data !== 'check-offline' || !event.ports[0]) return;
  event.waitUntil((async () => {
    try {
      const cache = await caches.open(current);
      const present = new Set((await cache.keys()).map(key => key.url));
      for (const url of urls.keys()) if (!present.has(url)) await restore(cache,url);
      event.ports[0].postMessage(true);
    } catch {
      event.ports[0].postMessage(false);
    }
  })());
});
