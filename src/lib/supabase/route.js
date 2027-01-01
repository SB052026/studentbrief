import { createServerClient } from '@supabase/ssr'
import { NextResponse } from 'next/server'

const SITE_ORIGIN = 'https://www.studentbrief.in'
const COOKIE_OPTIONS = {
  path: '/',
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
}

export function createRouteClient(request) {
  let response = NextResponse.next({ request })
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
            request.cookies.set(name, value, { ...options, ...COOKIE_OPTIONS })
          })
          response = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) => {
            response.cookies.set(name, value, { ...options, ...COOKIE_OPTIONS })
          })
        },
      },
    }
  )

  function redirect(destination) {
    const target = destination instanceof URL ? destination : new URL(destination, SITE_ORIGIN)
    const redirectResponse = NextResponse.redirect(target)
    response.cookies.getAll().forEach(cookie => redirectResponse.cookies.set(cookie))
    redirectResponse.headers.set('Cache-Control', 'private, no-store, max-age=0')
    redirectResponse.headers.set('Referrer-Policy', 'no-referrer')
    return redirectResponse
  }

  return { supabase, redirect }
}
