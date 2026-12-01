// Lets the app open without a signal, once it’s been opened with one.
//
// Pages and the list of notes come from the network first, so Cloudflare
// Access can still ask to sign in, and from the cache only when there’s no
// network. The built files in /assets have a hash in their names, so a cached
// one is never out of date and comes from the cache first
const cacheName = 'write-1'

self.addEventListener('install', () => self.skipWaiting())

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) {
        if (name !== cacheName) await caches.delete(name)
      }
      await self.clients.claim()
    })()
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== location.origin) return

  if (request.mode === 'navigate') {
    // Every address is the same page, which works out the route itself
    event.respondWith(fromNetwork(request, new Request('/')))
  } else if (url.pathname === '/api/notes') {
    event.respondWith(fromNetwork(request, request))
  } else if (url.pathname.startsWith('/assets/')) {
    event.respondWith(fromCache(request))
  }
})

async function fromNetwork(request, key) {
  try {
    const response = await fetch(request)
    if (response.ok && response.type === 'basic') {
      const cache = await caches.open(cacheName)
      await cache.put(key, response.clone())
    }
    return response
  } catch (error) {
    const cached = await caches.match(key)
    if (cached) return cached
    throw error
  }
}

async function fromCache(request) {
  const cached = await caches.match(request)
  if (cached) return cached
  const response = await fetch(request)
  if (response.ok) {
    const cache = await caches.open(cacheName)
    await cache.put(request, response.clone())
  }
  return response
}
