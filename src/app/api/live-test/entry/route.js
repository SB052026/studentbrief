import { createHash, randomBytes } from 'node:crypto'
import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import { createClient as createSupabaseClient } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/server'
import { isAdminIdentity, isGoogleStudentIdentity } from '@/lib/auth/admin'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
const COOKIE_NAME = 'sb_live_test_admission'
function getSessionId(accessToken) { try { return JSON.parse(Buffer.from(accessToken.split('.')[1], 'base64url').toString('utf8')).session_id || null } catch { return null } }

export async function POST() {
  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  const { data: { session } } = await supabase.auth.getSession()
  const authSessionId = session?.access_token ? getSessionId(session.access_token) : null
  if (authError || !authSessionId || !isGoogleStudentIdentity(user) || !user.email_confirmed_at) return NextResponse.json({ ok: false, error: 'Google student sign-in required.' }, { status: 401 })
  if (isAdminIdentity(user)) return NextResponse.json({ ok: false, error: 'Admin accounts cannot enter the Live Test waiting room.' }, { status: 403 })

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) return NextResponse.json({ ok: false, error: 'Live Test service unavailable.' }, { status: 503 })
  const admin = createSupabaseClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
  const { data: schedule, error } = await admin.from('live_test_schedule').select('start_at,duration_minutes,is_enabled').eq('id', 1).maybeSingle()
  if (error || !schedule?.is_enabled) return NextResponse.json({ ok: false, error: 'Live Test is not scheduled yet.' }, { status: 503 })
  const startAt = new Date(schedule.start_at).getTime()
  const durationMinutes = Number(schedule.duration_minutes)
  const endAt = startAt + durationMinutes * 60000
  const cutoffAt = startAt - 60000
  const now = Date.now()
  if (!Number.isFinite(startAt) || !Number.isInteger(durationMinutes) || durationMinutes < 1 || now >= cutoffAt) return NextResponse.json({ ok: false, error: 'Waiting-room entry closes 60 seconds before test start.' }, { status: 409 })

  const cookieStore = await cookies()
  const registrationToken = cookieStore.get('sb_live_test_registration')?.value
  if (!registrationToken) return NextResponse.json({ ok: false, error: 'Live Test registration required.' }, { status: 403 })
  const registrationHash = createHash('sha256').update(registrationToken).digest('hex')
  const { data: registration, error: registrationError } = await admin.from('live_test_registrations')
    .select('id').eq('device_token_hash', registrationHash).eq('user_id', user.id).eq('test_start_at', schedule.start_at).eq('is_blocked', false).maybeSingle()
  if (registrationError || !registration) return NextResponse.json({ ok: false, error: 'Valid Live Test registration required.' }, { status: 403 })

  const token = randomBytes(32).toString('base64url')
  const tokenHash = createHash('sha256').update(token).digest('hex')
  const { error: insertError } = await admin.from('live_test_admissions').insert({ token_hash: tokenHash, user_id: user.id, auth_session_id: authSessionId, expires_at: new Date(endAt).toISOString() })
  if (insertError) return NextResponse.json({ ok: false, error: 'Secure waiting-room entry could not be created.' }, { status: 503 })
  const response = NextResponse.json({ ok: true, startAt, endAt, serverNow: now }, { headers: { 'Cache-Control': 'private, no-store, max-age=0' } })
  response.cookies.set(COOKIE_NAME, token, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', expires: new Date(endAt + 7 * 86400000), maxAge: 7 * 86400 })
  return response
}
