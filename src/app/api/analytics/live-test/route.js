import { NextResponse } from 'next/server'
import { createHash } from 'node:crypto'
import { cookies } from 'next/headers'
import { createClient as createSupabaseClient } from '@supabase/supabase-js'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function reply(body, status = 200) {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
}

function sameOrigin(request) {
  const origin = request.headers.get('origin')
  const host = request.headers.get('x-forwarded-host') || request.headers.get('host')
  if (!origin || !host) return false
  try { return new URL(origin).host.toLowerCase() === host.toLowerCase() } catch { return false }
}

function hashToken(value) {
  return createHash('sha256').update(value).digest('hex')
}

function deviceFromAgent(value) {
  if (/Android/i.test(value)) return 'Android'
  if (/iPhone|iPad/i.test(value)) return 'iOS'
  if (/Windows/i.test(value)) return 'Windows'
  if (/Macintosh|Mac OS/i.test(value)) return 'macOS'
  if (/Linux/i.test(value)) return 'Linux'
  if (/CrOS/i.test(value)) return 'ChromeOS'
  return 'Unknown'
}

export async function POST(request) {
  if (!sameOrigin(request)) return reply({ ok: false, error: 'Origin not allowed.' }, 403)
  let body
  try {
    const raw = await request.text()
    if (raw.length > 1000) return reply({ ok: false, error: 'Invalid request.' }, 413)
    body = JSON.parse(raw)
  } catch {
    return reply({ ok: false, error: 'Invalid request.' }, 400)
  }

  const action = body?.action
  const locationConsent = body?.location_consent === true
  const locationName = locationConsent && typeof body?.location_name === 'string' ? body.location_name.trim().slice(0, 250) : null
  if (!['test_start', 'test_complete'].includes(action)) return reply({ ok: false, error: 'Invalid event.' }, 400)

  const cookieStore = await cookies()
  const registrationToken = cookieStore.get('sb_live_test_registration')?.value
  const admissionToken = cookieStore.get('sb_live_test_admission')?.value
  if (!registrationToken || !admissionToken) return reply({ ok: false, error: 'Live Test entry is not verified.' }, 403)

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !anonKey || !serviceKey) return reply({ ok: false, error: 'Analytics service unavailable.' }, 503)

  const registrationHash = hashToken(registrationToken)
  const admissionHash = hashToken(admissionToken)
  const lookupClient = createSupabaseClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { headers: {
      'x-live-test-registration-hash': registrationHash,
      'x-live-test-admission-hash': admissionHash,
    } },
  })
  const { data: schedule, error: scheduleError } = await lookupClient.from('live_test_schedule')
    .select('start_at,duration_minutes,is_enabled').eq('id', 1).maybeSingle()
  if (scheduleError || !schedule?.is_enabled || !schedule.start_at) return reply({ ok: false, error: 'Live Test schedule unavailable.' }, 403)

  const startAt = new Date(schedule.start_at).getTime()
  const endAt = startAt + Number(schedule.duration_minutes) * 60000
  const now = Date.now()
  if (!Number.isFinite(startAt) || !Number.isFinite(endAt)
    || now < startAt || (action === 'test_start' ? now >= endAt : now > endAt + 30 * 60000)) {
    return reply({ ok: false, error: 'Live Test event is outside the allowed test window.' }, 403)
  }

  const [{ data: registration, error: registrationError }, { data: admission, error: admissionError }] = await Promise.all([
    lookupClient.from('live_test_registrations').select('id').eq('device_token_hash', registrationHash)
      .eq('test_start_at', schedule.start_at).eq('is_blocked', false).maybeSingle(),
    lookupClient.from('live_test_admissions').select('token_hash').eq('token_hash', admissionHash).maybeSingle(),
  ])
  if (registrationError || admissionError || !registration || !admission) {
    return reply({ ok: false, error: 'Live Test entry is not verified.' }, 403)
  }

  const db = createSupabaseClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
  const agent = request.headers.get('user-agent') || ''
  const { error } = await db.from('analytics_events').insert({
    registration_id: registration.id,
    service: 'Live Test',
    item_title: 'Scheduled Live Test',
    action,
    page: '/practice-demo',
    device: deviceFromAgent(agent),
    location_name: locationName || null,
  })
  if (error && error.code !== '23505') return reply({ ok: false, error: 'Live Test activity could not be recorded.' }, 500)
  return reply({ ok: true })
}
