import { createRouteClient } from '@/lib/supabase/route'
import { isAdminUser } from '@/lib/auth/admin'

const ADMIN_LOGIN_PATH = '/sb-control-7f3c9a2e'
const ADMIN_PANEL_PATH = ADMIN_LOGIN_PATH + '/panel'

export async function GET(request) {
  const requestUrl = new URL(request.url)
  const requestedNext = requestUrl.searchParams.get('next') || ADMIN_PANEL_PATH
  const next = requestedNext === ADMIN_PANEL_PATH || requestedNext.startsWith(ADMIN_PANEL_PATH + '/')
    ? requestedNext
    : ADMIN_PANEL_PATH
  const { supabase, redirect } = createRouteClient(request)

  if (requestUrl.searchParams.has('error')) {
    await supabase.auth.signOut({ scope: 'local' })
    return redirect(`${ADMIN_LOGIN_PATH}?error=oauth`)
  }

  const code = requestUrl.searchParams.get('code')
  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    if (error) return redirect(`${ADMIN_LOGIN_PATH}?error=oauth`)
  }

  const { data: { user }, error: userError } = await supabase.auth.getUser()
  if (userError || !isAdminUser(user)) {
    await supabase.auth.signOut({ scope: 'local' })
    return redirect(`${ADMIN_LOGIN_PATH}?error=not-authorized`)
  }

  return redirect(next)
}
