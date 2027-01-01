import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { isAdminIdentity, isGoogleStudentIdentity } from '@/lib/auth/admin'

const PROFILE_FIELDS = 'name,mobile,dob,age,education,state,district,role,is_blocked'
const EDUCATION_OPTIONS = new Set(['8th Class', '9th Class', '10th Class', '11th Class', '12th Class', 'Diploma', 'Undergraduate', 'Graduation', 'Postgraduate', 'Masters'])

function hasCompleteProfile(profile) {
  if (!profile || profile.role !== 'student') return false
  const required = ['name', 'mobile', 'dob', 'education', 'state', 'district']
  return required.every(field => typeof profile[field] === 'string' && profile[field].trim().length > 0)
    && EDUCATION_OPTIONS.has(profile.education)
    && /^\d{4}-\d{2}-\d{2}$/.test(profile.dob)
    && Number.isInteger(Number(profile.age))
    && Number(profile.age) >= 13
    && Number(profile.age) <= 100
}

function redirectNoStore(url) {
  const response = NextResponse.redirect(url)
  response.headers.set('Cache-Control', 'private, no-store, max-age=0')
  return response
}

export async function GET(request) {
  const url = new URL(request.url)
  const code = url.searchParams.get('code')
  const supabase = await createClient()

  if (!code) {
    return redirectNoStore(new URL('/login?error=oauth', url.origin))
  }

  const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code)
  if (exchangeError) {
    return redirectNoStore(new URL('/login?error=oauth', url.origin))
  }

  const { data: { user }, error: userError } = await supabase.auth.getUser()

  if (!userError && isAdminIdentity(user)) {
    await supabase.auth.signOut({ scope: 'local' })
    return redirectNoStore(new URL('/login?error=invalid-id', url.origin))
  }

  if (userError || !isGoogleStudentIdentity(user)) {
    await supabase.auth.signOut({ scope: 'local' })
    return redirectNoStore(new URL('/login?error=account', url.origin))
  }

  const { data: profile, error: profileError } = await supabase
    .from('users')
    .select(PROFILE_FIELDS)
    .eq('id', user.id)
    .maybeSingle()

  if (profileError) {
    await supabase.auth.signOut({ scope: 'local' })
    return redirectNoStore(new URL('/login?error=profile', url.origin))
  }

  if (profile?.is_blocked === true) {
    await supabase.auth.signOut({ scope: 'local' })
    return redirectNoStore(new URL('/login?error=account-blocked', url.origin))
  }

  if (profile?.role && profile.role !== 'student') {
    await supabase.auth.signOut({ scope: 'local' })
    return redirectNoStore(new URL('/login?error=wrong-role', url.origin))
  }

  const requestedNext = url.searchParams.get('next') === '/live-test' ? '/live-test' : '/dashboard'
  return redirectNoStore(new URL(hasCompleteProfile(profile) ? requestedNext : `/complete-profile?next=${encodeURIComponent(requestedNext)}`, url.origin))
}
