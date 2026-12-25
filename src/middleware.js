import { NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'

const PROFILE_FIELDS = 'name,mobile,age,education,state,district,interested_jobs,role'

function isProfileComplete(profile) {
  if (!profile) return false
  const required = ['name', 'mobile', 'education', 'state', 'district', 'interested_jobs']
  return required.every(field => typeof profile[field] === 'string' && profile[field].trim().length > 0)
    && Number.isInteger(Number(profile.age))
    && Number(profile.age) >= 13
    && Number(profile.age) <= 100
}

export async function middleware(request) {
  let response = NextResponse.next({ request })
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() { return request.cookies.getAll() },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          response = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options))
        },
      },
    }
  )

  const { data: { user }, error } = await supabase.auth.getUser()
  const loginUrl = new URL('/login', request.url)
  loginUrl.searchParams.set('next', request.nextUrl.pathname + request.nextUrl.search)
  if (error || !user || user.app_metadata?.provider !== 'google') return NextResponse.redirect(loginUrl)

  const { data: profile, error: profileError } = await supabase
    .from('users')
    .select(PROFILE_FIELDS)
    .eq('id', user.id)
    .maybeSingle()

  if (profileError || profile?.role !== 'student' || !isProfileComplete(profile)) {
    return NextResponse.redirect(new URL('/complete-profile', request.url))
  }

  return response
}

export const config = {
  matcher: ['/dashboard/:path*'],
}
