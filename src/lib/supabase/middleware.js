import { createServerClient } from '@supabase/ssr'
import { NextResponse } from 'next/server'
import { isAdminUser, isGoogleStudentIdentity, isVerifiedStudentIdentity } from '@/lib/auth/admin'

const ADMIN_LOGIN_PATH = '/sb-control-7f3c9a2e'
const ADMIN_PANEL_PATH = `${ADMIN_LOGIN_PATH}/panel`
const STUDENT_PROFILE_FIELDS = 'name,mobile,dob,age,education,state,district,role,is_blocked'
const EDUCATION_OPTIONS = new Set(['8th Class', '9th Class', '10th Class', '11th Class', '12th Class', 'Diploma', 'Undergraduate', 'Graduation', 'Postgraduate', 'Masters'])
const SUPABASE_REQUEST_TIMEOUT_MS = 10000

function createBoundedFetch(onUnavailable) {
  return async function boundedFetch(input, init = {}) {
    const requestSignal = input && typeof input === 'object' ? input.signal : undefined
    const externalSignal = init.signal || requestSignal
    const controller = new AbortController()
    let timedOut = false
    const onExternalAbort = () => controller.abort(externalSignal.reason)

    if (externalSignal?.aborted) controller.abort(externalSignal.reason)
    else externalSignal?.addEventListener('abort', onExternalAbort, { once: true })

    const timeoutId = setTimeout(() => {
      timedOut = true
      controller.abort(new DOMException('Supabase request timed out', 'TimeoutError'))
    }, SUPABASE_REQUEST_TIMEOUT_MS)

    try {
      return await fetch(input, { ...init, signal: controller.signal })
    } catch (error) {
      if (externalSignal?.aborted && !timedOut) throw error

      onUnavailable?.()
      return new Response(
        JSON.stringify({ message: 'Supabase authentication is temporarily unavailable.' }),
        {
          status: timedOut ? 504 : 503,
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Retry-After': '10',
          },
        }
      )
    } finally {
      clearTimeout(timeoutId)
      externalSignal?.removeEventListener('abort', onExternalAbort)
    }
  }
}

function isStudentProfileComplete(profile) {
  if (!profile || profile.role !== 'student') return false
  const required = ['name', 'mobile', 'dob', 'education', 'state', 'district']
  return required.every(field => typeof profile[field] === 'string' && profile[field].trim().length > 0)
    && EDUCATION_OPTIONS.has(profile.education)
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

function rewriteWithCookies(destination, response, request) {
  // Preserve the nonce and route metadata headers for the rewritten page.
  // Without these, the CSP nonce generated in src/proxy.js is lost during
  // the internal rewrite and Next.js client scripts cannot hydrate.
  return copyCookies(
    response,
    NextResponse.rewrite(destination, { request: { headers: request.headers } })
  )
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

  let authRequestUnavailable = false
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      global: {
        fetch: createBoundedFetch(() => { authRequestUnavailable = true }),
      },
      cookieOptions: { path: '/', sameSite: 'lax', secure: process.env.NODE_ENV === 'production' },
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
  const isStudentProfileApiRoute = pathname === '/api/auth/student-profile'
  const isStudentDashboardRoute = pathname === '/dashboard' || pathname.startsWith('/dashboard/')
  const isStudentRoute = isStudentLogin || isStudentProfileRoute || isStudentProfileApiRoute || isStudentDashboardRoute

  if (!isAdminLogin && !isLegacyAdminRoute && !isAdminPanelRoute && !isStudentRoute) return response

  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authRequestUnavailable) {
    const unavailable = new NextResponse(
      'Admin authentication is temporarily unavailable. Please retry in a few seconds.',
      { status: 503, headers: { 'Retry-After': '10' } }
    )
    return copyCookies(response, unavailable)
  }
  const authenticatedUser = !authError && Boolean(user)
  const isAdmin = authenticatedUser && isAdminUser(user)

  if (isAdminLogin) {
    if (isAdmin) {
      return redirectWithCookies(redirectTo(request, ADMIN_PANEL_PATH), response)
    }
    if (authenticatedUser) {
      await clearLocalSession(supabase)
      return redirectWithCookies(redirectTo(request, ADMIN_LOGIN_PATH, '?error=not-authorized'), response)
    }
    return response
  }

  if (isLegacyAdminRoute || isAdminPanelRoute) {
    if (!isAdmin) {
      if (user) await clearLocalSession(supabase)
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
    return rewriteWithCookies(destination, response, request)
  }

  if (isStudentRoute) {
    // The profile API is also passed through this proxy so refreshed auth
    // cookies reach the Route Handler. Leave API error formatting to the handler.
    if (isStudentProfileApiRoute) return response

    if (isAdmin) {
      return redirectWithCookies(redirectTo(request, ADMIN_PANEL_PATH), response)
    }

    if (isStudentLogin) {
      if (!authenticatedUser) return response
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

    // Email links using the legacy implicit flow return tokens in the URL
    // fragment. Fragments never reach the server, so allow this one shell page
    // to hydrate and let the browser client exchange the fragment into cookies.
    if (isStudentProfileRoute && !user) return response

    if (authError || !user || !isVerifiedStudentIdentity(user)) {
      if (user) await clearLocalSession(supabase)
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

    if (isStudentProfileRoute && isStudentProfileComplete(profile)
      && request.nextUrl.searchParams.get('flow') !== 'register') {
      return redirectWithCookies(redirectTo(request, '/dashboard'), response)
    }
  }

  return response
}
