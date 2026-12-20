const scope = self.registration.scope
const prefix = 'chesscape:' + encodeURIComponent(scope) + ':'
const cacheName = prefix + '__VERSION__'
const files = /* FILES */ []
const urls = new Set(files.map(path => new URL(path, scope).href))
const index = new URL('index.html', scope).href
const api = new URL('api/', scope).href

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache =>
    cache.addAll([...urls].map(url => new Request(url, {cache: 'reload'})))))
})
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys())
      if (name.startsWith(prefix) && name !== cacheName) await caches.delete(name)
    await self.clients.claim()
  })())
})
self.addEventListener('fetch', event => {
  const {request} = event
  if (request.method !== 'GET' || !request.url.startsWith(scope) ||
      request.url.startsWith(api) || new URL(request.url).pathname === new URL(api).pathname.slice(0, -1)) return
  const key = request.mode === 'navigate' && new URL(request.url).pathname === new URL(scope).pathname
    ? index : request.url
  if (urls.has(key)) event.respondWith(caches.open(cacheName).then(cache => cache.match(key)))
})
