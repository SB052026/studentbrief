import { NextRequest } from 'next/server'
import { updateSession } from '@/lib/supabase/middleware'

export async function proxy(request) {
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64')
  const contentSecurityPolicy = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'`,
    "style-src 'self' 'unsafe-inline' ",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://nominatim.openstreetmap.org https://translate.google.com https://translate.googleapis.com https://vitals.vercel-insights.com https://*.vercel-insights.com",
    "frame-src 'self' https://*.supabase.co https://accounts.google.com https://www.youtube.com https://www.youtube-nocookie.com https://translate.google.com",
    "media-src 'self' blob: https:",
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self' https://accounts.google.com",
    "frame-ancestors 'none'",
    "upgrade-insecure-requests",
  ].join('; ')

  const requestHeaders = new Headers(request.headers)
  requestHeaders.set('x-nonce', nonce)
  requestHeaders.set('x-sb-path', request.nextUrl.pathname)
  requestHeaders.set('x-sb-search', request.nextUrl.search)
  requestHeaders.set('Content-Security-Policy', contentSecurityPolicy)

  const requestWithNonce = new NextRequest(request, { headers: requestHeaders })
  const response = await updateSession(requestWithNonce)
  response.headers.set('Content-Security-Policy', contentSecurityPolicy)

  return response
}

export const config = {
  matcher: [
    '/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
