import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { createClient as createServerSupabaseClient } from '@/lib/supabase/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

function jsonError(message, status) {
  return NextResponse.json({ ok: false, error: message }, {
    status,
    headers: { 'Cache-Control': 'no-store' },
  })
}

export async function POST(request) {
  const origin = request.headers.get('origin')
  const host = request.headers.get('x-forwarded-host') || request.headers.get('host')
  if (!origin || !host) return jsonError('Invalid request origin.', 403)

  try {
    if (new URL(origin).host.toLowerCase() !== host.toLowerCase()) {
      return jsonError('Cross-origin request blocked.', 403)
    }
  } catch {
    return jsonError('Invalid request origin.', 403)
  }

  let body
  try {
    const raw = await request.text()
    if (raw.length > 8192) return jsonError('Request is too large.', 413)
    body = JSON.parse(raw)
  } catch {
    return jsonError('Invalid JSON request.', 400)
  }

  const attemptId = body?.attemptId
  if (typeof attemptId !== 'string' || !UUID_RE.test(attemptId)) {
    return jsonError('Invalid attempt reference.', 400)
  }

  const sessionClient = await createServerSupabaseClient()
  const { data: { user }, error: authError } = await sessionClient.auth.getUser()
  if (authError || !user) return jsonError('Sign in required.', 401)

  const { data: profile, error: profileError } = await sessionClient
    .from('users')
    .select('role')
    .eq('id', user.id)
    .maybeSingle()
  if (profileError || profile?.role !== 'student') {
    return jsonError('Student access required.', 403)
  }

  // RLS restricts this lookup to the signed-in student's own submitted attempt.
  const { data: attempt, error: attemptError } = await sessionClient
    .from('mock_test_attempts')
    .select('id,test_id,status')
    .eq('id', attemptId)
    .eq('status', 'submitted')
    .maybeSingle()

  if (attemptError || !attempt) return jsonError('Submitted attempt not found.', 404)

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!supabaseUrl || !serviceRoleKey) {
    console.error('Mock answer review server credentials are not configured.')
    return jsonError('Answer review is temporarily unavailable.', 503)
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
  const { data: review, error: reviewError } = await admin
    .from('mock_questions')
    .select('id,correct_option,explanation,explanation_image,translations')
    .eq('mock_test_id', attempt.test_id)

  if (reviewError) {
    console.error('Mock answer review lookup failed:', reviewError.message)
    return jsonError('Answer review is temporarily unavailable.', 503)
  }

  return NextResponse.json({ ok: true, review: review || [] }, {
    headers: { 'Cache-Control': 'no-store' },
  })
}
