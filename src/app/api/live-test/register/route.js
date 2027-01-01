import { createHash, randomBytes } from 'node:crypto'
import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createClient as createSupabaseClient } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/server'
import { isAdminIdentity, isGoogleStudentIdentity } from '@/lib/auth/admin'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
const COOKIE_NAME = 'sb_live_test_registration'
const EDUCATION_OPTIONS = new Set(['8th Class', '9th Class', '10th Class', '11th Class', '12th Class', 'Diploma', 'Undergraduate', 'Graduation', 'Postgraduate', 'Masters'])
function getSessionId(accessToken) { try { return JSON.parse(Buffer.from(accessToken.split('.')[1], 'base64url').toString('utf8')).session_id || null } catch { return null } }
const fail = (error, status = 400) => NextResponse.json({ ok: false, error }, { status, headers: { 'Cache-Control': 'private, no-store, max-age=0' } })
const service = () => createSupabaseClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
})

function validProfile(profile) {
  return Boolean(profile && profile.role === 'student' && profile.is_blocked !== true
    && String(profile.name || '').trim().length >= 2
    && /^[6-9][0-9]{9}$/.test(String(profile.mobile || ''))
    && EDUCATION_OPTIONS.has(profile.education)
    && profile.dob && Number.isInteger(Number(profile.age)) && Number(profile.age) >= 13 && Number(profile.age) <= 100
    && String(profile.state || '').trim() && String(profile.district || '').trim())
}

function issueRegistrationCookie(response, token, endAt) {
  response.cookies.set(COOKIE_NAME, token, {
    httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/',
    expires: new Date(endAt + 7 * 86400000), maxAge: 7 * 86400,
  })
  response.headers.set('Cache-Control', 'private, no-store, max-age=0')
  return response
}

async function getAuthContext() {
  const supabase = await createClient()
  const { data: { user }, error } = await supabase.auth.getUser()
  const { data: { session } } = await supabase.auth.getSession()
  const sessionId = session?.access_token ? getSessionId(session.access_token) : null
  if (error || !user || !sessionId || user.app_metadata?.provider !== 'google' || !user.email_confirmed_at) return { user: null, profile: null, admin: false, sessionId: null }
  const admin = service()
  const { data: profile, error: profileError } = await admin.from('users')
    .select('id,name,email,mobile,dob,age,education,state,district,city,role,is_blocked')
    .eq('id', user.id).maybeSingle()
  if (profileError) return { user, profile: null, admin: false, profileError: true }
  return { user, profile, admin, profileError: false, sessionId }
}

async function getSchedule(admin) {
  const { data: schedule, error } = await admin.from('live_test_schedule')
    .select('start_at,duration_minutes,is_enabled').eq('id', 1).maybeSingle()
  if (error) return { error: true }
  const startAt = schedule?.start_at || null
  const startMs = startAt ? new Date(startAt).getTime() : NaN
  const duration = Number(schedule?.duration_minutes)
  const validSchedule = Boolean(schedule?.is_enabled && Number.isFinite(startMs) && Number.isInteger(duration) && duration >= 1 && duration <= 600)
  const { data: test, error: testError } = validSchedule
    ? await admin.from('live_tests').select('id,title,exam_name,total_questions,languages,instructions,instructions_locked,test_date,status')
      .eq('test_date', startAt).eq('status', 'upcoming').maybeSingle()
    : { data: null, error: null }
  if (testError) return { error: true }
  const cutoffAt = validSchedule ? startMs - 60000 : NaN
  const isOpen = Boolean(validSchedule && test && Date.now() < cutoffAt)
  return { schedule, startAt, startMs, duration, cutoffAt, validSchedule, isOpen, test }
}

export async function GET() {
  const { user, profile, admin, profileError, sessionId } = await getAuthContext()
  if (!admin && !profileError) {
    const publicAdmin = service()
    const timing = await getSchedule(publicAdmin)
    if (timing.error) return fail('Live Test schedule load nahi hua.', 503)
    return NextResponse.json({ ok: true, authenticated: false, needsLogin: true, registered: false, startAt: timing.startAt, durationMinutes: timing.duration, isOpen: timing.isOpen, isScheduled: timing.validSchedule, serverNow: Date.now(), test: timing.test }, { headers: { 'Cache-Control': 'private, no-store, max-age=0' } })
  }
  if (profileError) return fail('Student profile could not be verified.', 503)
  if (isAdminIdentity(user)) return NextResponse.json({ ok: true, adminBlocked: true, registered: false, isOpen: false, serverNow: Date.now() }, { headers: { 'Cache-Control': 'private, no-store, max-age=0' } })
  if (!validProfile(profile)) return NextResponse.json({ ok: true, authenticated: true, profileComplete: false, registered: false, isOpen: false, serverNow: Date.now() }, { headers: { 'Cache-Control': 'private, no-store, max-age=0' } })

  const timing = await getSchedule(admin)
  if (timing.error) return fail('Live Test schedule load nahi hua.', 503)
  const { data: registration, error } = await admin.from('live_test_registrations')
    .select('id,is_blocked').eq('user_id', user.id).eq('test_start_at', timing.startAt).maybeSingle()
  if (error) return fail('Registration status could not be checked.', 503)
  if (registration?.is_blocked) return NextResponse.json({ ok: true, authenticated: true, profileComplete: true, blocked: true, registered: false, startAt: timing.startAt, isOpen: timing.isOpen, serverNow: Date.now(), test: timing.test }, { headers: { 'Cache-Control': 'private, no-store, max-age=0' } })

  const now = Date.now()
  let registered = false
  if (registration && now < timing.cutoffAt) {
    const token = randomBytes(32).toString('base64url')
    const tokenHash = createHash('sha256').update(token).digest('hex')
    const { error: rotateError } = await admin.from('live_test_registrations').update({ device_token_hash: tokenHash })
      .eq('id', registration.id).eq('user_id', user.id)
    if (rotateError) return fail('Secure registration session could not be restored.', 503)
    registered = true
    const result = { ok: true, authenticated: true, profileComplete: true, registered, startAt: timing.startAt,
      durationMinutes: timing.duration, cutoffAt: timing.cutoffAt, isOpen: timing.isOpen, isScheduled: timing.validSchedule, serverNow: now, test: timing.test }
    return issueRegistrationCookie(NextResponse.json(result), token, timing.startMs + timing.duration * 60000)
  }
  if (registration && now >= timing.cutoffAt) {
    const cookieStore = await cookies()
    const existingToken = cookieStore.get(COOKIE_NAME)?.value
    const admissionToken = cookieStore.get('sb_live_test_admission')?.value
    if (existingToken && admissionToken && sessionId) {
      const existingHash = createHash('sha256').update(existingToken).digest('hex')
      const admissionHash = createHash('sha256').update(admissionToken).digest('hex')
      const [{ data: cookieRegistration }, { data: admission }] = await Promise.all([
        admin.from('live_test_registrations').select('id').eq('id', registration.id).eq('device_token_hash', existingHash).eq('user_id', user.id).maybeSingle(),
        admin.from('live_test_admissions').select('token_hash').eq('token_hash', admissionHash).eq('user_id', user.id)
          .eq('auth_session_id', sessionId).gt('expires_at', new Date(now).toISOString()).maybeSingle(),
      ])
      registered = Boolean(cookieRegistration && admission)
    }
  }
  const result = { ok: true, authenticated: true, profileComplete: true, registered, startAt: timing.startAt,
    durationMinutes: timing.duration, cutoffAt: Number.isFinite(timing.cutoffAt) ? timing.cutoffAt : null,
    isOpen: timing.isOpen, isScheduled: timing.validSchedule, serverNow: now, test: timing.test }
  return NextResponse.json(result, { headers: { 'Cache-Control': 'private, no-store, max-age=0' } })
}

export async function POST(request) {
  const origin = request.headers.get('origin')
  if (!origin || origin !== new URL(request.url).origin) return fail('Invalid request origin.', 403)
  const { user, profile, admin, profileError } = await getAuthContext()
  if (!admin && !profileError) return fail('Google sign-in required.', 401)
  if (profileError) return fail('Student profile could not be verified.', 503)
  if (isAdminIdentity(user)) return fail('Admin accounts cannot register for Live Test.', 403)
  if (!validProfile(profile)) return fail('Please complete your student profile before Live Test registration.', 409)

  const timing = await getSchedule(admin)
  if (timing.error) return fail('Live Test schedule load nahi hua.', 503)
  if (!timing.validSchedule || !timing.test) return fail('No published Live Test is linked to this schedule.', 409)
  if (Date.now() >= timing.cutoffAt) return fail('Registration closed. Registration ends 60 seconds before test start.', 409)

  const mobile = '+91' + String(profile.mobile)
  const { data: blockedRegistration, error: blockedCheckError } = await admin.from('live_test_registrations')
    .select('id').eq('mobile', mobile).eq('is_blocked', true).limit(1).maybeSingle()
  if (blockedCheckError) return fail('Registration service temporarily unavailable.', 503)
  if (blockedRegistration) return fail('This registration is blocked. Please contact the administrator.', 403)

  const clientIp = request.headers.get('x-real-ip')?.trim() || request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || ''
  if (!clientIp || clientIp.length > 64 || /[\s,]/.test(clientIp)) return fail('Request source could not be verified.', 400)
  const ipHash = createHash('sha256').update(clientIp).digest('hex')
  const { data: rateAllowed, error: rateError } = await admin.rpc('consume_public_event_rate_limit', { p_ip_hash: ipHash, p_action: 'live_test_registration' })
  if (rateError) return fail('Registration service temporarily unavailable.', 503)
  if (rateAllowed !== true) return fail('Too many requests. Please try again later.', 429)

  const token = randomBytes(32).toString('base64url')
  const tokenHash = createHash('sha256').update(token).digest('hex')
  const mobileValue = '+91' + String(profile.mobile)
  const payload = {
    user_id: user.id, name: String(profile.name).trim(), mobile: mobileValue, city: profile.city || null,
    age: Number(profile.age), age_verified: true, state: String(profile.state).trim(),
    district: String(profile.district).trim(), test_start_at: timing.startAt, device_token_hash: tokenHash,
  }
  const { data: existing, error: existingError } = await admin.from('live_test_registrations')
    .select('id,is_blocked').eq('user_id', user.id).eq('test_start_at', timing.startAt).maybeSingle()
  if (existingError) return fail('Registration status could not be checked.', 503)
  if (existing?.is_blocked) return fail('This registration is blocked. Please contact the administrator.', 403)
  let registrationId = existing?.id
  if (registrationId) {
    const { error } = await admin.from('live_test_registrations').update({ ...payload, device_token_hash: tokenHash }).eq('id', registrationId)
    if (error) return fail('Registration could not be restored.', 503)
  } else {
    const { data: inserted, error } = await admin.from('live_test_registrations').insert(payload).select('id').single()
    if (error) {
      if (error.code === '23505') return fail('This Google account or mobile is already registered for this Live Test.', 409)
      return fail('Registration save nahi ho paya. Dobara try karein.', 503)
    }
    registrationId = inserted.id
  }
  const endAt = timing.startMs + timing.duration * 60000
  const response = NextResponse.json({ ok: true, startAt: timing.startAt })
  return issueRegistrationCookie(response, token, endAt)
}
