import { createHash, randomBytes } from 'node:crypto'
import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const COOKIE_NAME = 'sb_live_test_admission'

export async function POST() {
  const supabase = await createClient()
  const { data: schedule, error } = await supabase
    .from('live_test_schedule')
    .select('id,start_at,duration_minutes,is_enabled')
    .eq('id', 1)
    .maybeSingle()

  if (error || !schedule || !schedule.is_enabled) {
    return NextResponse.json({ ok: false, error: 'Live Test is not scheduled yet.' }, { status: 503 })
  }

  const startAt = new Date(schedule.start_at).getTime()
  const durationMinutes = Number(schedule.duration_minutes)
  const endAt = startAt + durationMinutes * 60 * 1000
  const now = Date.now()

  if (!Number.isFinite(startAt) || !Number.isInteger(durationMinutes) || durationMinutes < 1 || now >= startAt) {
    return NextResponse.json({ ok: false, error: 'Waiting-room entry is closed.' }, { status: 409 })
  }

  const token = randomBytes(32).toString('base64url')
  const tokenHash = createHash('sha256').update(token).digest('hex')
  const { error: insertError } = await supabase
    .from('live_test_admissions')
    .insert({ token_hash: tokenHash, expires_at: new Date(endAt).toISOString() })

  if (insertError) {
    return NextResponse.json({ ok: false, error: 'Secure waiting-room entry could not be created.' }, { status: 503 })
  }

  const response = NextResponse.json({ ok: true, startAt, endAt, serverNow: now })
  response.cookies.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    expires: new Date(endAt),
    maxAge: Math.max(1, Math.ceil((endAt - now) / 1000)),
  })
  return response
}
