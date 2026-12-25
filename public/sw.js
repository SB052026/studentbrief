const CACHE_NAME = 'sb-v5'
const STATIC_CACHE = 'sb-static-v5'

const STATIC_ASSETS = [
  '/favicon.png',
  '/logo.png',
  '/manifest.json',
]

self.addEventListener('install', event => {
  self.skipWaiting()
  event.waitUntil(
    caches.open(STATIC_CACHE).then(cache => cache.addAll(STATIC_ASSETS).catch(() => {}))
  )
})

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(key => key.startsWith('sb-') && ![CACHE_NAME, STATIC_CACHE].includes(key))
          .map(key => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', event => {
  const request = event.request
  const url = new URL(request.url)

  if (request.method !== 'GET') return

  // Never cache navigations, authenticated Supabase responses, or private workspaces.
  // This prevents stale public pages appearing on private admin URLs and avoids
  // retaining user-specific API data in a shared origin cache.
  if (
    request.mode === 'navigate' ||
    url.hostname.includes('supabase.co') ||
    url.pathname.startsWith('/admin') ||
    url.pathname.startsWith('/sb-control-7f3c9a2e') ||
    url.pathname.startsWith('/operator') ||
    url.pathname.startsWith('/auth')
  ) return

  // Cache only versioned/static file types. HTML and API data stay network-only.
  if (/\.(?:png|jpg|jpeg|gif|webp|svg|ico|woff2?|css|js)$/.test(url.pathname)) {
    event.respondWith(
      caches.match(request).then(cached => {
        if (cached) return cached
        return fetch(request).then(response => {
          if (response && response.status === 200 && response.type === 'basic') {
            const clone = response.clone()
            caches.open(STATIC_CACHE).then(cache => cache.put(request, clone))
          }
          return response
        })
      })
    )
  }
})

self.addEventListener('message', event => {
  if (event.data === 'skipWaiting') self.skipWaiting()
})
