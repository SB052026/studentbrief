import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

const ADMIN_LOGIN_PATH = '/sb-control-7f3c9a2e'
const ADMIN_PANEL_PATH = `${ADMIN_LOGIN_PATH}/panel`

export async function GET(request) {
  const requestUrl = new URL(request.url)
  const code = requestUrl.searchParams.get('code')
  const requestedNext = requestUrl.searchParams.get('next') || ADMIN_PANEL_PATH
  // Admin OAuth callbacks may only return to the private admin namespace.
  const next = requestedNext === ADMIN_PANEL_PATH || requestedNext.startsWith(ADMIN_PANEL_PATH + '/')
    ? requestedNext
    : ADMIN_PANEL_PATH
  const supabase = await createClient()

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    if (error) {
      return NextResponse.redirect(new URL(`${ADMIN_LOGIN_PATH}?error=oauth`, requestUrl.origin))
    }
  }

  const { data: { user }, error: userError } = await supabase.auth.getUser()
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase()
  const authorized = !userError && Boolean(user?.email && adminEmail && user.email.toLowerCase() === adminEmail)

  if (!authorized) {
    await supabase.auth.signOut()
    return NextResponse.redirect(new URL(`${ADMIN_LOGIN_PATH}?error=not-authorized`, requestUrl.origin))
  }

  return NextResponse.redirect(new URL(next, requestUrl.origin))
}
