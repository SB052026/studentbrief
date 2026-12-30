import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { isAdminUser } from '@/lib/auth/admin'

const ADMIN_LOGIN_PATH = '/sb-control-7f3c9a2e'
const ADMIN_PANEL_PATH = ADMIN_LOGIN_PATH + '/panel'

export async function GET(request) {
  const requestUrl = new URL(request.url)
  const code = requestUrl.searchParams.get('code')
  const requestedNext = requestUrl.searchParams.get('next') || ADMIN_PANEL_PATH
  const next = requestedNext === ADMIN_PANEL_PATH || requestedNext.startsWith(ADMIN_PANEL_PATH + '/')
    ? requestedNext
    : ADMIN_PANEL_PATH
  const supabase = await createClient()

  if (requestUrl.searchParams.has('error')) {
    await supabase.auth.signOut({ scope: 'local' })
    const response = NextResponse.redirect(new URL(`${ADMIN_LOGIN_PATH}?error=oauth`, requestUrl.origin))
    response.headers.set('Cache-Control', 'private, no-store, max-age=0')
    return response
  }

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    if (error) {
      const response = NextResponse.redirect(new URL(`${ADMIN_LOGIN_PATH}?error=oauth`, requestUrl.origin))
      response.headers.set('Cache-Control', 'private, no-store, max-age=0')
      return response
    }
  }

  const { data: { user }, error: userError } = await supabase.auth.getUser()
  if (userError || !isAdminUser(user)) {
    await supabase.auth.signOut({ scope: 'local' })
    const response = NextResponse.redirect(new URL(`${ADMIN_LOGIN_PATH}?error=not-authorized`, requestUrl.origin))
    response.headers.set('Cache-Control', 'private, no-store, max-age=0')
    return response
  }

  const response = NextResponse.redirect(new URL(next, requestUrl.origin))
  response.headers.set('Cache-Control', 'private, no-store, max-age=0')
  return response
}
