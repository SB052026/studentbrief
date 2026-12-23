import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET(request) {
  const requestUrl = new URL(request.url)
  const code = requestUrl.searchParams.get('code')
  const requestedNext = requestUrl.searchParams.get('next') || '/admin'
  const next = requestedNext.startsWith('/') && !requestedNext.startsWith('//') ? requestedNext : '/admin'
  const supabase = await createClient()

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    if (error) {
      return NextResponse.redirect(new URL('/sb-control-7f3c9a2e?error=oauth', requestUrl.origin))
    }
  }

  const { data: { user }, error: userError } = await supabase.auth.getUser()
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase()
  const authorized = !userError && Boolean(user?.email && adminEmail && user.email.toLowerCase() === adminEmail)

  if (!authorized) {
    await supabase.auth.signOut()
    return NextResponse.redirect(new URL('/sb-control-7f3c9a2e?error=not-authorized', requestUrl.origin))
  }

  return NextResponse.redirect(new URL(next, requestUrl.origin))
}
