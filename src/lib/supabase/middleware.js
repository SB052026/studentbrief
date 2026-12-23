import { createServerClient } from '@supabase/ssr'
import { NextResponse } from 'next/server'

const ADMIN_LOGIN_PATH = '/sb-control-7f3c9a2e'

export async function updateSession(request) {
  let response = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          response = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options))
        },
      },
    }
  )

  const pathname = request.nextUrl.pathname
  const isAdminRoute = pathname === '/admin' || pathname.startsWith('/admin/')
  const isAdminLogin = pathname === ADMIN_LOGIN_PATH
  if (!isAdminRoute && !isAdminLogin) return response

  const { data: { user }, error } = await supabase.auth.getUser()
  const configuredAdmin = process.env.ADMIN_EMAIL?.trim().toLowerCase()
  const isAdmin = !error && Boolean(user?.email && configuredAdmin && user.email.toLowerCase() === configuredAdmin)

  if (isAdminRoute && !isAdmin) {
    const destination = request.nextUrl.clone()
    destination.pathname = ADMIN_LOGIN_PATH
    destination.search = user ? '?error=not-authorized' : ''
    return NextResponse.redirect(destination)
  }

  if (isAdminLogin && isAdmin) {
    const destination = request.nextUrl.clone()
    destination.pathname = '/admin'
    destination.search = ''
    return NextResponse.redirect(destination)
  }

  return response
}
