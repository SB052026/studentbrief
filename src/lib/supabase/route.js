import { createServerClient } from '@supabase/ssr'
import { NextResponse } from 'next/server'

const COOKIE_OPTIONS = {
  path: '/',
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
}

export function createRouteClient(request) {
  const requestOrigin = new URL(request.url).origin
  const siteOrigin = process.env.NODE_ENV === 'production'
    ? 'https://www.studentbrief.in'
    : requestOrigin
  const pendingCookies = new Map()
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookieOptions: COOKIE_OPTIONS,
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => {
            const cookieOptions = { ...options, ...COOKIE_OPTIONS }
            request.cookies.set(name, value, cookieOptions)
            pendingCookies.set(name, { name, value, options: cookieOptions })
          })
        },
      },
    }
  )

  function applyPendingCookies(response) {
    pendingCookies.forEach(({ name, value, options }) => response.cookies.set(name, value, options))
    response.headers.set('Cache-Control', 'private, no-store, max-age=0')
    response.headers.set('Referrer-Policy', 'no-referrer')
    return response
  }

  function redirect(destination) {
    const target = destination instanceof URL ? destination : new URL(destination, siteOrigin)
    return applyPendingCookies(NextResponse.redirect(target))
  }

  function json(payload, init = {}) {
    return applyPendingCookies(NextResponse.json(payload, init))
  }

  return { supabase, redirect, json }
}
