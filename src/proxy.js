import { NextRequest, NextResponse } from 'next/server'
import { updateSession } from '@/lib/supabase/middleware'

const CANONICAL_ORIGIN = 'https://www.studentbrief.in'

function noStoreRedirect(destination) {
  const response = NextResponse.redirect(destination)
  response.headers.set('Cache-Control', 'private, no-store, max-age=0')
  response.headers.set('Referrer-Policy', 'no-referrer')
  return response
}

export async function proxy(request) {
  const incomingUrl = new URL(request.url)
  const errorCode = incomingUrl.searchParams.get('error_code')
  const errorDescription = incomingUrl.searchParams.get('error_description') || ''
  if (errorCode === 'bad_oauth_state' || (incomingUrl.searchParams.get('error') === 'invalid_request' && /oauth state not found or expired/i.test(errorDescription))) {
    const response = noStoreRedirect(new URL('/login?error=session-expired', CANONICAL_ORIGIN))
    request.cookies.getAll().filter(cookie => /code-verifier/i.test(cookie.name)).forEach(cookie => {
      response.cookies.set(cookie.name, '', {
        path: '/',
        maxAge: 0,
        expires: new Date(0),
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
      })
    })
    return response
  }

  const isProfileEmailCallback = incomingUrl.pathname === '/complete-profile'
    && (incomingUrl.searchParams.has('code') || incomingUrl.searchParams.has('token_hash'))
  const isAuthExchangePath = isProfileEmailCallback
    || incomingUrl.pathname === '/auth/confirm'
    || incomingUrl.pathname === '/auth/student/callback'
    || incomingUrl.pathname === '/auth/callback'

  if (process.env.NODE_ENV === 'production' && !isAuthExchangePath
    && (incomingUrl.protocol !== 'https:' || incomingUrl.hostname !== 'www.studentbrief.in')) {
    return noStoreRedirect(new URL(incomingUrl.pathname + incomingUrl.search, CANONICAL_ORIGIN))
  }

  const appOrigin = process.env.NODE_ENV === 'production' && !isAuthExchangePath
    ? CANONICAL_ORIGIN
    : incomingUrl.origin

  if (isProfileEmailCallback) {
    const destination = new URL('/auth/confirm', appOrigin)
    for (const key of ['code', 'token_hash', 'type', 'next']) {
      const value = incomingUrl.searchParams.get(key)
      if (value) destination.searchParams.set(key, value)
    }
    return noStoreRedirect(destination)
  }

  if (incomingUrl.pathname === '/complete-profile' && incomingUrl.searchParams.has('error')) {
    return noStoreRedirect(new URL('/login?error=email-link', CANONICAL_ORIGIN))
  }

  const nonce = Buffer.from(crypto.randomUUID()).toString('base64')
  const contentSecurityPolicy = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'`,
    "style-src 'self' 'unsafe-inline' ",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://nominatim.openstreetmap.org https://translate.google.com https://translate.googleapis.com https://vitals.vercel-insights.com https://*.vercel-insights.com",
    "frame-src 'self' https://accounts.google.com https://www.youtube.com https://www.youtube-nocookie.com https://translate.google.com",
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
