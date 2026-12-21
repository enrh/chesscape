const scope = self.registration.scope;
const prefix = "chesscape:" + encodeURIComponent(scope) + ":";
const cacheName = prefix + version;
const urls = new Set(entries.map(([path]) => new URL(path, scope).href));

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    try {
      await cache.addAll(entries.map(([path, hash]) => new Request(new URL(path, scope), {
        cache: "reload",
        integrity: "sha256-" + btoa(String.fromCharCode(...hash.match(/../g).map(byte => parseInt(byte, 16)))),
      })));
    } catch (error) {
      await caches.delete(cacheName);
      throw error;
    }
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys())
      if (key.startsWith(prefix) && key !== cacheName) await caches.delete(key);
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  if (event.request.method !== "GET") return;
  let url = new URL(event.request.url);
  url.hash = "";
  if (event.request.mode === "navigate") {
    url.search = "";
    if (url.href === scope) url = new URL("index.html", scope);
  }
  if (urls.has(url.href))
    event.respondWith(caches.open(cacheName).then(async cache => await cache.match(url.href) || fetch(event.request)));
});
