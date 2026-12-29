// Lets the app open without a signal.
//
// It keeps the page and its files from the first visit. Pages, the lists of
// notes and posts, and the posts opened come from the network first, so Cloudflare Access can still ask to
// sign in, and from the cache only when there’s no network, or for a page,
// when the network’s taken three seconds without answering. The built files
// in /assets have a hash in their names, so a cached one is never out of date
// and comes from the cache first.
//
// Cloudflare answers with Vary: Origin, and the page asks for its script with
// an Origin the worker’s own requests don’t send, so a lookup ignores Vary
const cacheName = 'write-3'
const match = { ignoreVary: true }

self.addEventListener('install', (event) => {
  self.skipWaiting()
  event.waitUntil(keepPage())
})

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
    event.respondWith(fromNetwork(request, new Request('/'), 3000))
  } else if (/^\/api\/(notes|posts)(\/|$)/.test(url.pathname)) {
    event.respondWith(fromNetwork(request, request))
  } else if (url.pathname.startsWith('/assets/')) {
    event.respondWith(fromCache(request))
  }
})

// The page and the files it names, so the app opens offline after the first
// visit rather than the second. A redirect means Access wants a sign-in, and
// there’s nothing to keep yet
async function keepPage() {
  try {
    const response = await fetch('/', { redirect: 'manual' })
    if (!response.ok || response.type !== 'basic') return
    const page = await response.clone().text()
    const cache = await caches.open(cacheName)
    await cache.put('/', response)
    const files = [...page.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)]
    await cache.addAll(files.map(([, path]) => path))
  } catch {
    // Offline or refused, so the next visit keeps them instead
  }
}

async function fromNetwork(request, key, patience) {
  const network = fetch(request).then(async (response) => {
    if (response.ok && response.type === 'basic') {
      const cache = await caches.open(cacheName)
      await cache.put(key, response.clone())
    }
    return response
  })
  // On a weak signal the page opens from the cache, or waits on if it isn’t
  // there, and the network’s answer still updates the cache for next time
  const slow =
    patience &&
    new Promise((resolve) => setTimeout(resolve, patience)).then(
      async () => (await caches.match(key, match)) ?? network
    )
  try {
    return await (slow ? Promise.race([network, slow]) : network)
  } catch (error) {
    const cached = await caches.match(key, match)
    if (cached) return cached
    throw error
  }
}

async function fromCache(request) {
  const cached = await caches.match(request, match)
  if (cached) return cached
  const response = await fetch(request)
  if (response.ok) {
    const cache = await caches.open(cacheName)
    await cache.put(request, response.clone())
  }
  return response
}
