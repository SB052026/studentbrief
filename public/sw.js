const CACHE_NAME = 'sb-v6'
const STATIC_CACHE = 'sb-static-v6'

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

  // Never intercept navigations, Next.js runtime/build assets, authenticated
  // Supabase responses, or private workspaces. Next.js chunks must always match
  // the HTML/build that references them or React hydration can silently fail.
  if (
    request.mode === 'navigate' ||
    url.pathname.startsWith('/_next/') ||
    url.hostname.includes('supabase.co') ||
    url.pathname.startsWith('/admin') ||
    url.pathname.startsWith('/sb-control-7f3c9a2e') ||
    url.pathname.startsWith('/operator') ||
    url.pathname.startsWith('/auth')
  ) return

  // Cache only public visual/font assets. Never cache executable JavaScript,
  // stylesheets, HTML, or API responses in the service worker.
  if (/\.(?:png|jpg|jpeg|gif|webp|svg|ico|woff2?)$/.test(url.pathname)) {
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
