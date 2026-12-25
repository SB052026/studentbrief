const CACHE_NAME = 'sb-v4'
const STATIC_CACHE = 'sb-static-v4'
const API_CACHE = 'sb-api-v4'

const STATIC_ASSETS = [
  '/',
  '/favicon.png',
  '/logo.png',
  '/manifest.json',
  '/jobs',
  '/results',
  '/admitcard',
  '/answerkey',
  '/syllabus',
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
        keys.filter(key => ![CACHE_NAME, STATIC_CACHE, API_CACHE].includes(key)).map(key => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url)
  if (event.request.method !== 'GET') return

  // Private workspaces must always be fetched fresh, never served from cache.
  if (
    url.pathname.startsWith('/admin') ||
    url.pathname.startsWith('/sb-control-7f3c9a2e') ||
    url.pathname.startsWith('/operator')
  ) return

  if (url.hostname.includes('supabase.co')) {
    event.respondWith(
      fetch(event.request).then(response => {
        if (response && response.status === 200) {
          const clone = response.clone()
          caches.open(API_CACHE).then(cache => {
            cache.put(event.request, clone)
            setTimeout(() => cache.delete(event.request), 5 * 60 * 1000)
          })
        }
        return response
      }).catch(() => caches.match(event.request))
    )
    return
  }

  if (url.pathname.match(/\.(png|jpg|jpeg|gif|webp|svg|ico|woff|woff2|css|js)$/)) {
    event.respondWith(
      caches.match(event.request).then(cached => {
        if (cached) return cached
        return fetch(event.request).then(response => {
          if (response && response.status === 200) {
            const clone = response.clone()
            caches.open(STATIC_CACHE).then(cache => cache.put(event.request, clone))
          }
          return response
        }).catch(() => cached)
      })
    )
    return
  }

  event.respondWith(
    fetch(event.request).then(response => {
      if (response && response.status === 200) {
        const clone = response.clone()
        caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone))
      }
      return response
    }).catch(() => caches.match(event.request))
  )
})

self.addEventListener('message', event => {
  if (event.data === 'skipWaiting') self.skipWaiting()
})
