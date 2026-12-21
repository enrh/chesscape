const scope = self.registration.scope;
const prefix = "chesscape:" + encodeURIComponent(scope) + ":";
const name = prefix + version;
const assets = new Map(Object.entries(files).map(([path, integrity]) => [new URL(path, scope).href, integrity]));

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(name);
    try {
      await cache.addAll(Array.from(assets, ([url, integrity]) => new Request(url, { integrity, cache: "reload" })));
    } catch (error) {
      await caches.delete(name);
      throw error;
    }
  })());
});
self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(prefix) && key !== name) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});
self.addEventListener("fetch", event => {
  const requested = new URL(event.request.url);
  requested.hash = "";
  const url = requested.href === scope ? new URL("index.html", scope).href : requested.href;
  if (event.request.method === "GET" && assets.has(url)) {
    event.respondWith(caches.open(name).then(async cache => await cache.match(url) || fetch(event.request)));
  }
});
