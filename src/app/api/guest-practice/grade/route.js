import { createHash } from 'node:crypto'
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

  // Vercel supplies x-real-ip at the edge. Never accept a client-provided
  // forwarded-for value as the primary rate-limit identity.
  const clientIp = request.headers.get('x-real-ip')?.trim()
  if (!clientIp || clientIp.length > 64) {
    return jsonError('Request could not be securely rate limited.', 503)
  }

  const contentLength = Number(request.headers.get('content-length') || 0)
  if (contentLength > 32768) return jsonError('Submission is too large.', 413)

  let body
  try {
    const raw = await request.text()
    if (raw.length > 32768) return jsonError('Submission is too large.', 413)
    body = JSON.parse(raw)
  } catch {
    return jsonError('Invalid JSON submission.', 400)
  }

  const kind = body?.kind
  const testId = body?.testId
  const answers = body?.answers
  const subject = body?.subject
  const topic = body?.topic
  if (!['mock', 'pyp'].includes(kind) || typeof testId !== 'string' || !UUID_RE.test(testId)) {
    return jsonError('Invalid practice reference.', 400)
  }
  if (subject !== undefined && (kind !== 'pyp' || typeof subject !== 'string' || !subject.trim() || subject.length > 120)) {
    return jsonError('Invalid subject filter.', 400)
  }
  if (topic !== undefined && (kind !== 'pyp' || typeof topic !== 'string' || !topic.trim() || topic.length > 120)) {
    return jsonError('Invalid topic filter.', 400)
  }
  if (!answers || typeof answers !== 'object' || Array.isArray(answers)) {
    return jsonError('Invalid answer payload.', 400)
  }

  const questionTimes = body?.questionTimes ?? {}
  if (!questionTimes || typeof questionTimes !== 'object' || Array.isArray(questionTimes)) {
    return jsonError('Invalid question timing data.', 400)
  }
  const timeEntries = Object.entries(questionTimes)
  if (timeEntries.length > 200 || timeEntries.some(([id, seconds]) =>
    !UUID_RE.test(id) || !Number.isInteger(seconds) || seconds < 0 || seconds > 86400
  )) {
    return jsonError('Invalid question timing data.', 400)
  }

  const entries = Object.entries(answers)
  if (entries.length > 200 || entries.some(([id, answer]) =>
    !UUID_RE.test(id) || !['A', 'B', 'C', 'D'].includes(answer)
  )) {
    return jsonError('Invalid answer payload.', 400)
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!supabaseUrl || !serviceRoleKey) {
    console.error('Guest practice server credentials are not configured.')
    return jsonError('Practice service is temporarily unavailable.', 503)
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
  const ipHash = createHash('sha256')
    .update(serviceRoleKey)
    .update(':')
    .update(clientIp)
    .digest('hex')

  const { data: allowed, error: rateError } = await admin.rpc('consume_guest_practice_rate_limit', {
    p_ip_hash: ipHash,
    p_kind: kind,
    p_test_id: testId,
  })
  if (rateError) {
    console.error('Guest practice rate-limit check failed:', rateError.message)
    return jsonError('Practice service is temporarily unavailable.', 503)
  }
  if (allowed !== true) {
    return NextResponse.json({ ok: false, error: 'Too many practice submissions. Please try again later.' }, {
      status: 429,
      headers: { 'Cache-Control': 'no-store', 'Retry-After': '86400' },
    })
  }

  let result
  if (kind === 'pyp' && subject !== undefined) {
    const { data: subjectQuestions, error: subjectError } = await admin
      .from('pyp_questions')
      .select('id,correct_option')
      .eq('pyp_id', testId)
      .eq('category', subject)
      .limit(5000)

    if (subjectError) {
      console.error('PYQ subject grading lookup failed:', subjectError.message)
      return jsonError('Result could not be calculated.', 503)
    }
    if (!subjectQuestions?.length) return jsonError('No questions found for this subject.', 404)

    const validIds = new Set(subjectQuestions.map((question) => question.id))
    if (entries.some(([id]) => !validIds.has(id))) {
      return jsonError('Answers do not match the selected subject.', 400)
    }

    const correctCount = subjectQuestions.reduce((total, question) =>
      total + (answers[question.id] && answers[question.id] === String(question.correct_option || '').toUpperCase() ? 1 : 0), 0)
    const wrongCount = entries.length - correctCount
    const total = subjectQuestions.length
    result = {
      total_questions: total,
      correct_count: correctCount,
      wrong_count: wrongCount,
      skipped_count: Math.max(0, total - correctCount - wrongCount),
      accuracy: entries.length ? Math.round((correctCount / entries.length) * 10000) / 100 : 0,
      marks_obtained: correctCount,
      max_marks: total,
    }
  } else {
    const { data: gradedResult, error } = await admin.rpc('grade_guest_practice_secure', {
      p_kind: kind,
      p_test_id: testId,
      p_answers: answers,
    })
    if (error || !gradedResult) {
      console.error('Guest practice grading failed:', error?.message || 'Empty result')
      const status = error?.code === 'P0002' ? 404 : error?.code === '22023' ? 400 : 503
      return jsonError(status === 404 ? 'Practice paper not found.' : status === 400 ? 'Invalid submission.' : 'Result could not be calculated.', status)
    }
    result = gradedResult
  }

  if (kind === 'mock') {
    const { data: mockTest, error: mockTestError } = await admin.from('mock_tests')
      .select('mode,subject_ids,topic_ids').eq('id', testId).maybeSingle()
    if (mockTestError || !mockTest) return jsonError('Mock Test not found.', 404)
    let reviewQuery = admin.from('mock_questions').select('id,correct_option,explanation,explanation_image,translations').eq('mock_test_id', testId)
    if (mockTest.mode === 'subject' && mockTest.subject_ids?.length === 1) reviewQuery = reviewQuery.eq('subject_id', mockTest.subject_ids[0])
    else if (mockTest.mode === 'topic' && mockTest.topic_ids?.length) reviewQuery = reviewQuery.in('topic_id', mockTest.topic_ids)
    else if (mockTest.mode === 'full' && mockTest.subject_ids?.length) reviewQuery = reviewQuery.in('subject_id', mockTest.subject_ids)
    const { data: review, error: reviewError } = await reviewQuery
    if (reviewError) {
      console.error('Mock answer review lookup failed:', reviewError.message)
      return jsonError('Answer review is temporarily unavailable.', 503)
    }
    result.review = review || []
    result.question_times = questionTimes
  }

  // PYQ answer review remains restricted to authenticated student accounts.
  if (kind === 'pyp') {
    try {
      const sessionClient = await createServerSupabaseClient()
      const { data: { user } } = await sessionClient.auth.getUser()
      if (user) {
        const { data: profile } = await sessionClient
          .from('users')
          .select('role')
          .eq('id', user.id)
          .maybeSingle()
        if (profile?.role === 'student') {
          let reviewQuery = admin
            .from('pyp_questions')
            .select('id,correct_option,explanation,explanation_image,translations')
            .eq('pyp_id', testId)
          if (subject !== undefined) reviewQuery = reviewQuery.eq('category', subject)
          const { data: review, error: reviewError } = await reviewQuery
          if (reviewError) {
            console.error('PYP answer review lookup failed:', reviewError.message)
          } else {
            result.review = review || []
          }
        }
      }
    } catch (reviewAuthError) {
      console.error('PYP answer review authorization failed:', reviewAuthError?.message || 'Unknown error')
    }
  }

  // Persist a submitted PYQ only for a verified student. The user ID is always
  // taken from the server-validated Supabase session, never from request JSON.
  if (kind === 'pyp') {
    const sessionClient = await createServerSupabaseClient()
    const { data: { user } } = await sessionClient.auth.getUser()
    if (user) {
      const { data: profile } = await sessionClient.from('users').select('role').eq('id', user.id).maybeSingle()
      if (profile?.role === 'student') {
        const submissionKey = body?.submissionKey
        if (typeof submissionKey !== 'string' || !UUID_RE.test(submissionKey)) {
          return jsonError('Invalid submission reference.', 400)
        }
        const durationSeconds = Number(body?.duration_seconds || 0)
        if (!Number.isInteger(durationSeconds) || durationSeconds < 0 || durationSeconds > 86400) {
          return jsonError('Invalid attempt duration.', 400)
        }
        const submittedAt = new Date().toISOString()
        const startedAt = new Date(Date.now() - durationSeconds * 1000).toISOString()
        const attemptRecord = {
          user_id: user.id,
          test_kind: 'pyp',
          pyp_id: testId,
          subject_name: typeof subject === 'string' ? subject.trim() : null,
          topic_name: typeof topic === 'string' ? topic.trim() : null,
          status: 'submitted',
          started_at: startedAt,
          submitted_at: submittedAt,
          duration_seconds: durationSeconds,
          answers,
          total_questions: Number(result.total_questions || 0),
          correct_count: Number(result.correct_count || 0),
          wrong_count: Number(result.wrong_count || 0),
          skipped_count: Number(result.skipped_count || 0),
          marks_obtained: Number(result.marks_obtained || 0),
          max_marks: Number(result.max_marks || 0),
          submission_key: submissionKey,
        }
        const { data: savedAttempt, error: saveError } = await admin
          .from('test_engine_attempts')
          .insert(attemptRecord)
          .select('id')
          .single()
        if (saveError && saveError.code !== '23505') {
          console.error('Student PYQ attempt persistence failed:', saveError.message)
          return jsonError('Your result was calculated but could not be saved. Please retry once.', 503)
        }
        if (savedAttempt?.id) result.attempt_id = savedAttempt.id
        else {
          const { data: existingAttempt } = await admin.from('test_engine_attempts')
            .select('id').eq('user_id', user.id).eq('submission_key', submissionKey).maybeSingle()
          if (existingAttempt?.id) result.attempt_id = existingAttempt.id
        }
      }
    }
  }

  return NextResponse.json({ ok: true, result }, {
    headers: { 'Cache-Control': 'no-store' },
  })
}
