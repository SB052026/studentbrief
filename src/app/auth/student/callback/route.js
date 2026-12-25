import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

const PROFILE_FIELDS = 'name,mobile,age,education,state,district,interested_jobs,role'

function hasCompleteProfile(profile) {
  if (!profile) return false
  const required = ['name', 'mobile', 'education', 'state', 'district', 'interested_jobs']
  return required.every(field => typeof profile[field] === 'string' && profile[field].trim().length > 0)
    && Number.isInteger(Number(profile.age))
    && Number(profile.age) >= 13
    && Number(profile.age) <= 100
}

export async function GET(request) {
  const url = new URL(request.url)
  const code = url.searchParams.get('code')
  const supabase = await createClient()

  if (!code) {
    return NextResponse.redirect(new URL('/login?error=oauth', url.origin))
  }

  const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code)
  if (exchangeError) {
    return NextResponse.redirect(new URL('/login?error=oauth', url.origin))
  }

  const { data: { user }, error: userError } = await supabase.auth.getUser()
  const configuredAdmin = process.env.ADMIN_EMAIL?.trim().toLowerCase()

  // Admin identities are never admitted through the student OAuth entry point.
  if (!userError && user?.email && configuredAdmin && user.email.toLowerCase() === configuredAdmin) {
    await supabase.auth.signOut()
    return NextResponse.redirect(new URL('/login?error=invalid-id', url.origin))
  }

  if (userError || !user?.id || !user.email || user.app_metadata?.provider !== 'google') {
    await supabase.auth.signOut()
    return NextResponse.redirect(new URL('/login?error=account', url.origin))
  }

  const { data: profile, error: profileError } = await supabase
    .from('users')
    .select(PROFILE_FIELDS)
    .eq('id', user.id)
    .maybeSingle()

  if (profileError) {
    await supabase.auth.signOut()
    return NextResponse.redirect(new URL('/login?error=profile', url.origin))
  }

  if (profile?.role && profile.role !== 'student') {
    await supabase.auth.signOut()
    return NextResponse.redirect(new URL('/login?error=wrong-role', url.origin))
  }

  return NextResponse.redirect(new URL(hasCompleteProfile(profile) ? '/dashboard' : '/complete-profile', url.origin))
}
