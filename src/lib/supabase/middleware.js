import { createServerClient } from '@supabase/ssr'
import { NextResponse } from 'next/server'
import { isAdminEmail, isAdminUser, isGoogleStudentIdentity } from '@/lib/auth/admin'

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
  target.headers.set('Cache-Control', 'private, no-store, max-age=0')
  return target
}

function redirectWithCookies(destination, response) {
  return copyCookies(response, NextResponse.redirect(destination))
}

function rewriteWithCookies(destination, response) {
  return copyCookies(response, NextResponse.rewrite(destination))
}

async function getStudentProfile(supabase, userId) {
  const { data, error } = await supabase
    .from('users')
    .select(STUDENT_PROFILE_FIELDS)
    .eq('id', userId)
    .maybeSingle()
  return { profile: data, error }
}

async function clearLocalSession(supabase) {
  await supabase.auth.signOut({ scope: 'local' })
}

function redirectTo(request, pathname, query = '') {
  const destination = request.nextUrl.clone()
  destination.pathname = pathname
  destination.search = query
  return destination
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
          cookiesToSet.forEach(({ name, value, options }) => request.cookies.set(name, value, options))
          response = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options))
          response.headers.set('Cache-Control', 'private, no-store, max-age=0')
        },
      },
    }
  )

  const pathname = request.nextUrl.pathname
  const isLegacyAdminRoute = pathname === '/admin' || pathname.startsWith('/admin/')
  const isAdminLogin = pathname === ADMIN_LOGIN_PATH
  const isAdminPanelRoute = pathname === ADMIN_PANEL_PATH || pathname.startsWith(ADMIN_PANEL_PATH + '/')
  const isStudentLogin = pathname === '/login'
  const isStudentProfileRoute = pathname === '/complete-profile'
  const isStudentDashboardRoute = pathname === '/dashboard' || pathname.startsWith('/dashboard/')
  const isStudentRoute = isStudentLogin || isStudentProfileRoute || isStudentDashboardRoute

  if (!isAdminLogin && !isLegacyAdminRoute && !isAdminPanelRoute && !isStudentRoute) return response

  const { data: { user }, error: authError } = await supabase.auth.getUser()
  const authenticatedUser = !authError && Boolean(user)
  const isAdmin = authenticatedUser && isAdminUser(user)

  if (isAdminLogin) {
    if (isAdmin) {
      return redirectWithCookies(redirectTo(request, ADMIN_PANEL_PATH), response)
    }
    if (authenticatedUser || authError) {
      await clearLocalSession(supabase)
      return redirectWithCookies(redirectTo(request, ADMIN_LOGIN_PATH, '?error=not-authorized'), response)
    }
    return response
  }

  if (isLegacyAdminRoute || isAdminPanelRoute) {
    if (!isAdmin) {
      if (user || authError) await clearLocalSession(supabase)
      return redirectWithCookies(redirectTo(request, ADMIN_LOGIN_PATH, '?error=not-authorized'), response)
    }

    if (isLegacyAdminRoute) {
      const legacyPath = pathname.slice('/admin'.length)
      return redirectWithCookies(redirectTo(request, ADMIN_PANEL_PATH + legacyPath, request.nextUrl.search), response)
    }

    const adminRelativePath = pathname.slice(ADMIN_PANEL_PATH.length)
    const destination = redirectTo(
      request,
      adminRelativePath ? `/admin${adminRelativePath}` : '/admin',
      request.nextUrl.search
    )
    return rewriteWithCookies(destination, response)
  }

  if (isStudentRoute) {
    if (isAdmin) {
      return redirectWithCookies(redirectTo(request, ADMIN_PANEL_PATH), response)
    }

    if (isStudentLogin) {
      if (!authenticatedUser) {
        if (authError) await clearLocalSession(supabase)
        return response
      }
      if (!isGoogleStudentIdentity(user)) {
        await clearLocalSession(supabase)
        return redirectWithCookies(redirectTo(request, '/login', '?error=account'), response)
      }

      const { profile, error: profileError } = await getStudentProfile(supabase, user.id)
      if (profileError) {
        await clearLocalSession(supabase)
        return redirectWithCookies(redirectTo(request, '/login', '?error=profile'), response)
      }
      if (profile?.is_blocked === true) {
        await clearLocalSession(supabase)
        return redirectWithCookies(redirectTo(request, '/login', '?error=account-blocked'), response)
      }
      if (profile?.role && profile.role !== 'student') {
        await clearLocalSession(supabase)
        return redirectWithCookies(redirectTo(request, '/login', '?error=wrong-role'), response)
      }
      return redirectWithCookies(
        redirectTo(request, isStudentProfileComplete(profile) ? '/dashboard' : '/complete-profile'),
        response
      )
    }

    if (authError || !user || !isGoogleStudentIdentity(user)) {
      if (user || authError) await clearLocalSession(supabase)
      return redirectWithCookies(redirectTo(request, '/login'), response)
    }

    const { profile, error: profileError } = await getStudentProfile(supabase, user.id)
    if (profileError) {
      await clearLocalSession(supabase)
      return redirectWithCookies(redirectTo(request, '/login', '?error=profile'), response)
    }
    if (profile?.is_blocked === true) {
      await clearLocalSession(supabase)
      return redirectWithCookies(redirectTo(request, '/login', '?error=account-blocked'), response)
    }
    if (profile?.role && profile.role !== 'student') {
      await clearLocalSession(supabase)
      return redirectWithCookies(redirectTo(request, '/login', '?error=wrong-role'), response)
    }

    if (isStudentDashboardRoute) {
      if (!isStudentProfileComplete(profile)) {
        return redirectWithCookies(redirectTo(request, '/complete-profile'), response)
      }
      return response
    }

    if (isStudentProfileRoute && isStudentProfileComplete(profile)) {
      return redirectWithCookies(redirectTo(request, '/dashboard'), response)
    }
  }

  return response
}
