const scope = self.registration.scope;
const prefix = "chesscape:" + encodeURIComponent(scope) + ":";
const cacheName = prefix + version;
const assets = new Map(
  Object.entries(files).map(([path, integrity]) => [
    new URL(path, scope).href,
    integrity,
  ]),
);

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(cacheName);
      try {
        await cache.addAll(
          Array.from(
            assets,
            ([url, integrity]) =>
              new Request(url, {
                integrity,
                cache: "reload",
                redirect: "error",
              }),
          ),
        );
      } catch (error) {
        await caches.delete(cacheName);
        throw error;
      }
      // Controlled tabs may still need lazy chunks from their original release.
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith(prefix) && key !== cacheName)
          await caches.delete(key);
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const location = new URL(request.url);
  location.hash = "";
  const url =
    location.href === scope ? new URL("index.html", scope).href : location.href;
  if (!assets.has(url)) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(cacheName);
      return (await cache.match(url)) || fetch(request);
    })(),
  );
});
