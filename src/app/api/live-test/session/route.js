import { createHash } from 'node:crypto'
import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { createClient as createSessionClient } from '@/lib/supabase/server'
import { isGoogleStudentIdentity, isAdminIdentity } from '@/lib/auth/admin'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
const REG_COOKIE = 'sb_live_test_registration'
const ADMISSION_COOKIE = 'sb_live_test_admission'
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
function getSessionId(accessToken) { try { return JSON.parse(Buffer.from(accessToken.split('.')[1], 'base64url').toString('utf8')).session_id || null } catch { return null } }
const fail = (error, status = 400) => NextResponse.json({ ok: false, error }, { status, headers: { 'Cache-Control': 'no-store' } })

async function getContext(allowSubmitGrace = false, allowResultReadAfterEnd = false) {
  const sessionClient = await createSessionClient()
  const { data: { user }, error: authError } = await sessionClient.auth.getUser()
  const { data: { session } } = await sessionClient.auth.getSession()
  const authSessionId = session?.access_token ? getSessionId(session.access_token) : null
  if (authError || !authSessionId || !isGoogleStudentIdentity(user) || !user.email_confirmed_at || isAdminIdentity(user)) return { error: fail('Google student sign-in required.', 401) }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) return { error: fail('Live Test service unavailable.', 503) }
  const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
  const store = await cookies()
  const registrationToken = store.get(REG_COOKIE)?.value
  const admissionToken = store.get(ADMISSION_COOKIE)?.value
  if (!registrationToken || !admissionToken) return { error: fail('A valid Live Test registration and waiting-room entry are required.', 403) }
  const registrationHash = createHash('sha256').update(registrationToken).digest('hex')
  const admissionHash = createHash('sha256').update(admissionToken).digest('hex')
  const now = Date.now()
  const admissionQuery = admin.from('live_test_admissions').select('token_hash,expires_at,user_id,auth_session_id').eq('token_hash', admissionHash).eq('user_id', user.id).eq('auth_session_id', authSessionId)
  if (!allowResultReadAfterEnd) admissionQuery.gt('expires_at', new Date(now - (allowSubmitGrace ? 15000 : 0)).toISOString())
  const [scheduleResult, admissionResult] = await Promise.all([
    admin.from('live_test_schedule').select('start_at,duration_minutes,is_enabled').eq('id', 1).maybeSingle(),
    admissionQuery.maybeSingle(),
  ])
  const schedule = scheduleResult.data
  if (scheduleResult.error || admissionResult.error || !admissionResult.data || !schedule?.is_enabled) return { error: fail('Live Test entry could not be verified.', 403) }
  const startMs = new Date(schedule.start_at).getTime()
  const duration = Number(schedule.duration_minutes)
  const endMs = startMs + duration * 60000
  if (!Number.isFinite(startMs) || !Number.isInteger(duration) || duration < 1 || now < startMs) return { error: fail('The Live Test has not started yet.', 409) }
  if (now >= endMs + (allowSubmitGrace ? 15000 : 0) && !allowResultReadAfterEnd) return { error: fail('The Live Test time window has ended.', 410) }
  const { data: registration, error: registrationError } = await admin.from('live_test_registrations')
    .select('id,name,is_blocked,user_id').eq('device_token_hash', registrationHash).eq('test_start_at', schedule.start_at).eq('user_id', user.id).maybeSingle()
  if (registrationError || !registration || registration.is_blocked) return { error: fail('Your Live Test registration is invalid or blocked.', 403) }
  const { data: test, error: testError } = await admin.from('live_tests').select('id,title,exam_name,test_date,duration_minutes,total_questions,languages,instructions,instructions_locked,subject_ids')
    .eq('test_date', schedule.start_at).eq('status', 'upcoming').maybeSingle()
  if (testError || !test) return { error: fail('No Live Test is linked to this schedule.', 404) }
  return { admin, registration, test, schedule, startMs, endMs, now }
}

export async function GET() {
  const context = await getContext(false, true)
  if (context.error) return context.error
  const { admin, registration, test, startMs, endMs, now } = context
  const { error: attemptCreateError } = await admin.from('live_test_attempts').insert({ registration_id: registration.id, live_test_id: test.id })
  if (attemptCreateError && attemptCreateError.code !== '23505') return fail('Live Test attempt could not be initialized.', 503)
  const [questionsResult, submissionResult, attemptResult] = await Promise.all([
    admin.from('live_questions').select('id,question,option_a,option_b,option_c,option_d,question_image,option_a_image,option_b_image,option_c_image,option_d_image,translations')
      .eq('live_test_id', test.id).order('created_at', { ascending: true }),
    admin.from('live_test_submissions').select('id,total_questions,correct_count,wrong_count,skipped_count,submitted_at,duration_seconds')
      .eq('registration_id', registration.id).eq('live_test_id', test.id).maybeSingle(),
    admin.from('live_test_attempts').select('answers').eq('registration_id', registration.id).eq('live_test_id', test.id).maybeSingle(),
  ])
  if (questionsResult.error || submissionResult.error || attemptResult.error) return fail('Live Test could not be loaded.', 503)
  const questions = (questionsResult.data || []).map(question => { const safeTranslations = { ...(question.translations || {}) }; for (const language of Object.keys(safeTranslations)) { if (safeTranslations[language] && typeof safeTranslations[language] === 'object') { const { explanation, explanation_image, correct_option, ...safe } = safeTranslations[language]; safeTranslations[language] = safe } } return { ...question, translations: safeTranslations } })
  let review = []
  if (submissionResult.data) {
    const { data: reviewRows, error: reviewError } = await admin.from('live_questions').select('id,correct_option,explanation,explanation_image,translations').eq('live_test_id', test.id).order('created_at', { ascending: true })
    if (reviewError) return fail('Live Test review could not be loaded.', 503)
    review = reviewRows || []
  }
  if (now >= endMs && !submissionResult.data) return fail('The Live Test time window has ended and no submission was recorded.', 410)
  if (!questions.length) return fail('This Live Test has no questions yet.', 409)
  return NextResponse.json({
    ok: true, test: { id: test.id, title: test.title, exam_name: test.exam_name, duration_minutes: test.duration_minutes, languages: test.languages || ['en'], instructions: test.instructions, instructions_locked: test.instructions_locked },
    questions, review, answers: attemptResult.data?.answers || {}, startAt: startMs, endAt: endMs, serverNow: now, submitted: submissionResult.data || null,
  }, { headers: { 'Cache-Control': 'no-store' } })
}

export async function POST(request) {
  const origin = request.headers.get('origin')
  if (!origin || origin !== new URL(request.url).origin) return fail('Invalid request origin.', 403)
  let body
  try { const raw = await request.text(); if (raw.length > 65536) return fail('Submission is too large.', 413); body = JSON.parse(raw) } catch { return fail('Invalid submission.', 400) }
  const action = body?.action === 'save' ? 'save' : 'submit'
  const context = await getContext(action === 'submit')
  if (context.error) return context.error
  const { admin, registration, test, startMs, now } = context
  const answers = body?.answers
  if (!answers || typeof answers !== 'object' || Array.isArray(answers) || Object.keys(answers).length > 500) return fail('Invalid answer data.', 400)
  const { data: questions, error: questionError } = await admin.from('live_questions').select('id,correct_option,explanation,explanation_image,translations')
    .eq('live_test_id', test.id)
  if (questionError || !questions?.length) return fail('Live Test answer key unavailable.', 503)
  const validIds = new Set(questions.map(q => q.id))
  if (Object.entries(answers).some(([id, value]) => !UUID.test(id) || !validIds.has(id) || !['A', 'B', 'C', 'D'].includes(value))) return fail('One or more submitted answers are invalid.', 400)
  if (action === 'save') {
    const { error: saveError } = await admin.from('live_test_attempts').upsert({ registration_id: registration.id, live_test_id: test.id, answers, updated_at: new Date(now).toISOString() }, { onConflict: 'registration_id,live_test_id' })
    if (saveError) return fail('Answers could not be saved. Check your connection and retry.', 503)
    return NextResponse.json({ ok: true, saved: true }, { headers: { 'Cache-Control': 'no-store' } })
  }
  const existing = await admin.from('live_test_submissions').select('id').eq('registration_id', registration.id).eq('live_test_id', test.id).maybeSingle()
  if (existing.error) return fail('Submission status could not be checked.', 503)
  if (existing.data) return fail('This Live Test has already been submitted.', 409)
  const correct = questions.filter(q => answers[q.id] && answers[q.id] === q.correct_option).length
  const attempted = Object.keys(answers).length
  const wrong = attempted - correct
  const skipped = questions.length - attempted
  const durationSeconds = Math.max(0, Math.min(Math.floor((now - startMs) / 1000), Number(test.duration_minutes) * 60))
  const { error: insertError } = await admin.from('live_test_submissions').insert({
    registration_id: registration.id, live_test_id: test.id, answers, total_questions: questions.length,
    correct_count: correct, wrong_count: wrong, skipped_count: skipped, duration_seconds: durationSeconds,
  })
  if (insertError) return fail(insertError.code === '23505' ? 'This Live Test has already been submitted.' : 'Result could not be saved.', insertError.code === '23505' ? 409 : 503)
  await admin.from('live_test_attempts').update({ answers, updated_at: new Date(now).toISOString() }).eq('registration_id', registration.id).eq('live_test_id', test.id)
  const review = questions.map(q => ({ id: q.id, correct_option: q.correct_option, explanation: q.explanation, explanation_image: q.explanation_image, translations: q.translations || {} }))
  return NextResponse.json({ ok: true, result: { total_questions: questions.length, correct_count: correct, wrong_count: wrong, skipped_count: skipped, duration_seconds: durationSeconds }, review }, { headers: { 'Cache-Control': 'no-store' } })
}
