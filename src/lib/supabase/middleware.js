import { createServerClient } from '@supabase/ssr'
import { NextResponse } from 'next/server'

const ADMIN_LOGIN_PATH = '/sb-control-7f3c9a2e'
const STUDENT_PROFILE_FIELDS = 'name,mobile,age,education,state,district,interested_jobs,role'

function isStudentProfileComplete(profile) {
  if (!profile || profile.role !== 'student') return false
  const required = ['name', 'mobile', 'education', 'state', 'district', 'interested_jobs']
  return required.every(field => typeof profile[field] === 'string' && profile[field].trim().length > 0)
    && Number.isInteger(Number(profile.age))
    && Number(profile.age) >= 13
    && Number(profile.age) <= 100
}

function redirectWithCookies(destination, response) {
  const redirectResponse = NextResponse.redirect(destination)
  response.cookies.getAll().forEach(({ name, value, ...options }) => {
    redirectResponse.cookies.set(name, value, options)
  })
  return redirectResponse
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
  const isAdminRoute = pathname === '/admin' || pathname.startsWith('/admin/')
  const isAdminLogin = pathname === ADMIN_LOGIN_PATH
  const isStudentRoute = pathname === '/dashboard' || pathname.startsWith('/dashboard/')

  if (!isAdminRoute && !isAdminLogin && !isStudentRoute) return response

  const { data: { user }, error } = await supabase.auth.getUser()
  const configuredAdmin = process.env.ADMIN_EMAIL?.trim().toLowerCase()
  const isAdmin = !error && Boolean(user?.email && configuredAdmin && user.email.toLowerCase() === configuredAdmin)

  if (isAdminRoute && !isAdmin) {
    const destination = request.nextUrl.clone()
    destination.pathname = ADMIN_LOGIN_PATH
    destination.search = user ? '?error=not-authorized' : ''
    return redirectWithCookies(destination, response)
  }

  if (isAdminLogin && isAdmin) {
    const destination = request.nextUrl.clone()
    destination.pathname = '/admin'
    destination.search = ''
    return redirectWithCookies(destination, response)
  }

  if (isStudentRoute) {
    if (isAdmin) {
      const destination = request.nextUrl.clone()
      destination.pathname = '/admin'
      destination.search = ''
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
