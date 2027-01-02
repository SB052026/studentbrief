import { createRouteClient } from '@/lib/supabase/route'
import { isAdminIdentity, isGoogleStudentIdentity } from '@/lib/auth/admin'

const PROFILE_FIELDS = 'name,mobile,dob,age,education,state,district,role,is_blocked'
const EDUCATION_OPTIONS = new Set(['8th Class', '9th Class', '10th Class', '11th Class', '12th Class', 'Diploma', 'Undergraduate', 'Graduation', 'Postgraduate', 'Masters'])

function hasCompleteProfile(profile) {
  if (!profile || profile.role !== 'student') return false
  const required = ['name', 'mobile', 'dob', 'education', 'state', 'district']
  return required.every(field => typeof profile[field] === 'string' && profile[field].trim().length > 0)
    && EDUCATION_OPTIONS.has(profile.education)
    && /^\\d{4}-\\d{2}-\\d{2}$/.test(profile.dob)
    && Number.isInteger(Number(profile.age))
    && Number(profile.age) >= 13
    && Number(profile.age) <= 100
}

export async function GET(request) {
  const url = new URL(request.url)
  const { supabase, redirect } = createRouteClient(request)
  const code = url.searchParams.get('code')

  if (!code) return redirect('/login?error=oauth')

  const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code)
  if (exchangeError) return redirect('/login?error=oauth')

  const { data: { user }, error: userError } = await supabase.auth.getUser()
  if (!userError && isAdminIdentity(user)) {
    await supabase.auth.signOut({ scope: 'local' })
    return redirect('/login?error=invalid-id')
  }
  if (userError || !isGoogleStudentIdentity(user)) {
    await supabase.auth.signOut({ scope: 'local' })
    return redirect('/login?error=account')
  }

  const { data: profile, error: profileError } = await supabase
    .from('users')
    .select(PROFILE_FIELDS)
    .eq('id', user.id)
    .maybeSingle()

  if (profileError) {
    await supabase.auth.signOut({ scope: 'local' })
    return redirect('/login?error=profile')
  }
  if (profile?.is_blocked === true) {
    await supabase.auth.signOut({ scope: 'local' })
    return redirect('/login?error=account-blocked')
  }
  if (profile?.role && profile.role !== 'student') {
    await supabase.auth.signOut({ scope: 'local' })
    return redirect('/login?error=wrong-role')
  }

  const requestedNext = url.searchParams.get('next') === '/live-test' ? '/live-test' : '/dashboard'
  const forceRegistration = url.searchParams.get('flow') === 'register'
  return redirect(!forceRegistration && hasCompleteProfile(profile)
    ? requestedNext
    : `/complete-profile?flow=${forceRegistration ? 'register' : 'login'}&next=${encodeURIComponent(requestedNext)}`)
}
