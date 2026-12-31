import { NextResponse } from 'next/server'
import { createClient as createSupabaseClient } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/server'
import { isAdminUser } from '@/lib/auth/admin'
import { createBoundedFetch } from '@/lib/supabase/boundedFetch'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

function json(data, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: { 'Cache-Control': 'no-store' },
  })
}

function createServiceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) return null
  return createSupabaseClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: createBoundedFetch() },
  })
}

export async function POST(request) {
  const origin = request.headers.get('origin')
  if (!origin || origin !== new URL(request.url).origin) return json({ ok: false, error: 'Invalid request origin.' }, 403)

  const sessionClient = await createClient()
  const { data: { user }, error: authError } = await sessionClient.auth.getUser()
  if (authError || !isAdminUser(user)) {
    return json({ ok: false, error: 'Admin access required.' }, 403)
  }

  let body
  try {
    body = await request.json()
  } catch {
    return json({ ok: false, error: 'Invalid request body.' }, 400)
  }

  const source = body?.source
  const studentId = String(body?.studentId || '')
  const action = body?.action
  if (!['student', 'live'].includes(source) || !UUID_PATTERN.test(studentId) || !['toggle-block', 'delete'].includes(action)) {
    return json({ ok: false, error: 'Invalid student action.' }, 400)
  }

  const supabase = createServiceClient()
  if (!supabase) return json({ ok: false, error: 'Admin action service is unavailable.' }, 503)

  if (source === 'live') {
    const { data: registration, error: lookupError } = await supabase
      .from('live_test_registrations')
      .select('id,is_blocked')
      .eq('id', studentId)
      .maybeSingle()
    if (lookupError) return json({ ok: false, error: 'Could not verify the Live Test registration.' }, 500)
    if (!registration) return json({ ok: false, error: 'Registration not found.' }, 404)

    if (action === 'toggle-block') {
      const isBlocked = !registration.is_blocked
      const { error } = await supabase.from('live_test_registrations')
        .update({ is_blocked: isBlocked }).eq('id', studentId)
      if (error) return json({ ok: false, error: 'Could not update the registration status.' }, 500)
      return json({ ok: true, is_blocked: isBlocked })
    }

    const { data: deleted, error } = await supabase.from('live_test_registrations')
      .delete().eq('id', studentId).select('id').maybeSingle()
    if (error) return json({ ok: false, error: 'Could not permanently delete the registration.' }, 500)
    if (!deleted) return json({ ok: false, error: 'Registration was not found.' }, 404)
    return json({ ok: true, deleted: true })
  }

  const { data: profile, error: profileError } = await supabase.from('users')
    .select('id,is_blocked').eq('id', studentId).maybeSingle()
  if (profileError) return json({ ok: false, error: 'Could not verify the student profile.' }, 500)
  if (!profile) return json({ ok: false, error: 'Student profile not found.' }, 404)

  if (action === 'toggle-block') {
    const isBlocked = !profile.is_blocked
    const { error } = await supabase.from('users')
      .update({ is_blocked: isBlocked }).eq('id', studentId)
    if (error) return json({ ok: false, error: 'Could not update the student profile status.' }, 500)
    return json({ ok: true, is_blocked: isBlocked })
  }

  const { data: deleted, error: deleteError } = await supabase.from('users')
    .delete().eq('id', studentId).select('id').maybeSingle()
  if (deleteError) return json({ ok: false, error: 'Could not permanently delete the student profile row.' }, 500)
  if (!deleted) return json({ ok: false, error: 'Student profile was not found.' }, 404)
  return json({ ok: true, deleted: true })
}
