import { createServerClient } from '@supabase/ssr'
import { NextResponse } from 'next/server'

const ADMIN_LOGIN_PATH = '/sb-control-7f3c9a2e'
const ADMIN_PANEL_PATH = `${ADMIN_LOGIN_PATH}/panel`
const STUDENT_PROFILE_FIELDS = 'name,mobile,age,education,state,district,interested_jobs,role,is_blocked'

function isStudentProfileComplete(profile) {
  if (!profile || profile.role !== 'student') return false
  const required = ['name', 'mobile', 'education', 'state', 'district', 'interested_jobs']
  return required.every(field => typeof profile[field] === 'string' && profile[field].trim().length > 0)
    && Number.isInteger(Number(profile.age))
    && Number(profile.age) >= 13
    && Number(profile.age) <= 100
}

function copyCookies(source, target) {
  source.cookies.getAll().forEach(({ name, value, ...options }) => {
    target.cookies.set(name, value, options)
  })
  return target
}

function redirectWithCookies(destination, response) {
  return copyCookies(response, NextResponse.redirect(destination))
}

function rewriteWithCookies(destination, response) {
  return copyCookies(response, NextResponse.rewrite(destination))
}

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
  const isLegacyAdminRoute = pathname === '/admin' || pathname.startsWith('/admin/')
  const isAdminLogin = pathname === ADMIN_LOGIN_PATH
  const isAdminPanelRoute = pathname === ADMIN_PANEL_PATH || pathname.startsWith(ADMIN_PANEL_PATH + '/')
  const isAdminRoute = isLegacyAdminRoute || isAdminPanelRoute
  const isStudentRoute = pathname === '/dashboard'
  const isPublicHome = pathname === '/'

  // Google/Supabase can fall back to the configured Site URL when a callback
  // URL is not allow-listed. If the signed-in user is the Admin, never leave
  // them on the public homepage: send them straight to the private panel.
  if (!isAdminRoute && !isAdminLogin && !isStudentRoute && !isPublicHome) return response

  const { data: { user }, error } = await supabase.auth.getUser()
  const configuredAdmin = process.env.ADMIN_EMAIL?.trim().toLowerCase()
  const isAdmin = !error && Boolean(user?.email && configuredAdmin && user.email.toLowerCase() === configuredAdmin)

  if (isAdminRoute && !isAdmin) {
    const destination = request.nextUrl.clone()
    destination.pathname = ADMIN_LOGIN_PATH
    destination.search = '?error=not-authorized'
    return redirectWithCookies(destination, response)
  }

  if (isPublicHome && isAdmin) {
    const destination = request.nextUrl.clone()
    destination.pathname = ADMIN_PANEL_PATH
    destination.search = ''
    return redirectWithCookies(destination, response)
  }

  if (isAdminLogin && isAdmin) {
    const destination = request.nextUrl.clone()
    destination.pathname = ADMIN_PANEL_PATH
    destination.search = ''
    return redirectWithCookies(destination, response)
  }

  // Old /admin URLs never render in the browser. Keep internal route files,
  // but expose the entire admin workspace only below the private admin prefix.
  if (isLegacyAdminRoute && isAdmin) {
    const destination = request.nextUrl.clone()
    destination.pathname = ADMIN_PANEL_PATH + pathname.slice('/admin'.length)
    return redirectWithCookies(destination, response)
  }

  // Serve the existing admin route tree internally while keeping the private URL visible.
  if (isAdminPanelRoute && isAdmin) {
    const destination = request.nextUrl.clone()
    const adminRelativePath = pathname.slice(ADMIN_PANEL_PATH.length)
    destination.pathname = adminRelativePath ? `/admin${adminRelativePath}` : '/admin'
    destination.search = request.nextUrl.search
    return rewriteWithCookies(destination, response)
  }

  if (isStudentRoute) {
    if (isAdmin) {
      await supabase.auth.signOut()
      const destination = request.nextUrl.clone()
      destination.pathname = '/login'
      destination.search = '?error=invalid-id'
      return redirectWithCookies(destination, response)
    }

    if (error || !user || user.app_metadata?.provider !== 'google') {
      const destination = request.nextUrl.clone()
      destination.pathname = '/login'
      destination.search = ''
      destination.searchParams.set('next', request.nextUrl.pathname + request.nextUrl.search)
      return redirectWithCookies(destination, response)
    }

    const { data: profile, error: profileError } = await supabase
      .from('users')
      .select(STUDENT_PROFILE_FIELDS)
      .eq('id', user.id)
      .maybeSingle()

    if (profile?.is_blocked === true) {
      await supabase.auth.signOut()
      const destination = request.nextUrl.clone()
      destination.pathname = '/login'
      destination.search = '?error=account-blocked'
      return redirectWithCookies(destination, response)
    }

    if (profile?.role && profile.role !== 'student') {
      await supabase.auth.signOut()
      const destination = request.nextUrl.clone()
      destination.pathname = '/login'
      destination.search = '?error=wrong-role'
      return redirectWithCookies(destination, response)
    }

    if (profileError || !isStudentProfileComplete(profile)) {
      const destination = request.nextUrl.clone()
      destination.pathname = '/complete-profile'
      destination.search = ''
      return redirectWithCookies(destination, response)
    }
  }

  return response
}
