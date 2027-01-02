import { createRouteClient } from '@/lib/supabase/route'
import { isVerifiedStudentIdentity } from '@/lib/auth/admin'

const ALLOWED_EMAIL_LINK_TYPES = new Set(['signup', 'invite', 'magiclink', 'email'])

export async function GET(request) {
  const url = new URL(request.url)
  const { supabase, redirect } = createRouteClient(request)
  const code = url.searchParams.get('code')
  const tokenHash = url.searchParams.get('token_hash')
  const type = url.searchParams.get('type')

  let verificationError = null
  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    verificationError = error
  } else if (tokenHash && ALLOWED_EMAIL_LINK_TYPES.has(type)) {
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type })
    verificationError = error
  } else {
    return redirect('/login?error=email-link')
  }

  if (verificationError) return redirect('/login?error=email-link')

  const { data: { user }, error: userError } = await supabase.auth.getUser()
  if (userError || !isVerifiedStudentIdentity(user)) {
    await supabase.auth.signOut({ scope: 'local' })
    return redirect('/login?error=email-link')
  }

  const next = url.searchParams.get('next') === '/live-test' ? '/live-test' : '/dashboard'
  return redirect(`/complete-profile?next=${encodeURIComponent(next)}`)
}
