import { NextResponse } from 'next/server'
import { createClient as createAdminClient } from '@supabase/supabase-js'
import { createClient as createServerClient } from '@/lib/supabase/server'
import { isAdminUser } from '@/lib/auth/admin'
import { createBoundedFetch } from '@/lib/supabase/boundedFetch'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const fail = (error, status = 400) => NextResponse.json({ ok: false, error }, { status, headers: { 'Cache-Control': 'no-store' } })
function validIds(value) { return Array.isArray(value) && value.length <= 100 && value.every(id => typeof id === 'string' && UUID.test(id)) && new Set(value).size === value.length }
function validLanguages(value) { return Array.isArray(value) && value.length >= 1 && value.length <= 2 && value.every(v => ['en', 'hi'].includes(v)) && new Set(value).size === value.length }

async function clients() {
  const session = await createServerClient()
  const { data: { user }, error } = await session.auth.getUser()
  if (error || !isAdminUser(user)) return { error: fail('Admin access required.', 403) }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) return { error: fail('Test service is unavailable.', 503) }
  return { admin: createAdminClient(url, key, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: createBoundedFetch() } }) }
}

export async function GET(request) {
  const { admin, error } = await clients()
  if (error) return error
  const kind = new URL(request.url).searchParams.get('kind')
  if (!['mock', 'live'].includes(kind)) return fail('Invalid test type.', 400)

  const isMock = kind === 'mock'
  const [tests, departments, subjects, topics, departmentMaps, subjectMaps] = await Promise.all([
    isMock
      ? admin.from('mock_tests').select('*').order('created_at', { ascending: false })
      : admin.from('live_tests').select('*').order('created_at', { ascending: false }),
    admin.from('job_categories').select('id,name,full_name,short_name').order('name'),
    admin.from('mock_subjects').select('id,name').order('name'),
    admin.from('mock_topics').select('id,subject_id,name').order('name'),
    isMock
      ? admin.from('mock_test_department_map').select('mock_test_id,job_category_id')
      : admin.from('live_test_department_map').select('live_test_id,job_category_id'),
    isMock
      ? Promise.resolve({ data: [], error: null })
      : admin.from('live_test_subject_map').select('live_test_id,subject_id'),
  ])

  if (tests.error) return fail('Test list could not be loaded. Please retry.', 500)
  const rows = tests.data || []
  const mapRows = departmentMaps.error ? [] : (departmentMaps.data || [])
  const subjectsMapRows = subjectMaps.error ? [] : (subjectMaps.data || [])
  const attach = rows.map(row => ({
    ...row,
    department_ids: mapRows.filter(item => item[isMock ? 'mock_test_id' : 'live_test_id'] === row.id).map(item => item.job_category_id),
    ...(isMock ? {} : { subject_map_ids: subjectsMapRows.filter(item => item.live_test_id === row.id).map(item => item.subject_id) }),
  }))

  return NextResponse.json({
    ok: true,
    mockTests: isMock ? attach : [],
    liveTests: isMock ? [] : attach,
    departments: departments.error ? [] : (departments.data || []),
    subjects: subjects.error ? [] : (subjects.data || []),
    topics: topics.error ? [] : (topics.data || []),
  }, { headers: { 'Cache-Control': 'private, no-store' } })
}
export async function POST(request) {
  const origin = request.headers.get('origin')
  if (!origin || origin !== new URL(request.url).origin) return fail('Invalid request origin.', 403)
  let body
  try { const raw = await request.text(); if (raw.length > 32768) return fail('Request too large.', 413); body = JSON.parse(raw) } catch { return fail('Invalid JSON request.') }
  const { admin, error } = await clients()
  if (error) return error
  const kind = body?.kind
  if (!['mock', 'live'].includes(kind)) return fail('Invalid test type.')
  if (body?.action === 'enable_language') {
    if (typeof body.id !== 'string' || !UUID.test(body.id) || body.language !== 'hi') return fail('Invalid language request.')
    const table = kind === 'mock' ? 'mock_tests' : 'live_tests'
    const { data: test, error: lookupError } = await admin.from(table).select('id,languages').eq('id', body.id).maybeSingle()
    if (lookupError || !test) return fail('Test not found.', 404)
    const languages = [...new Set([...(Array.isArray(test.languages) ? test.languages : ['en']), 'hi'])]
    const { error: updateError } = await admin.from(table).update({ languages }).eq('id', test.id)
    if (updateError) return fail('Hindi could not be enabled for this test.', 500)
    return NextResponse.json({ ok: true, languages }, { headers: { 'Cache-Control': 'no-store' } })
  }
  if (body?.action === 'publish') {
    if (typeof body.id !== 'string' || !UUID.test(body.id)) return fail('Invalid test reference.')
    if (kind === 'mock') {
      const { data: test, error: testError } = await admin.from('mock_tests').select('id,total_questions,mode,subject_ids,topic_ids').eq('id', body.id).maybeSingle()
      if (testError || !test) return fail('Mock Test not found.', 404)
      const [questions, departments] = await Promise.all([
        admin.from('mock_questions').select('id', { count: 'exact', head: true }).eq('mock_test_id', test.id),
        admin.from('mock_test_department_map').select('job_category_id').eq('mock_test_id', test.id),
      ])
      if (questions.error || departments.error) return fail('Mock Test readiness could not be verified.', 503)
      if ((questions.count || 0) !== Number(test.total_questions)) return fail(`Add exactly ${test.total_questions} questions before publishing. Current: ${questions.count || 0}.`)
      if (!departments.data?.length || !test.subject_ids?.length) return fail('At least one department and one subject are required before publishing.')
      if (test.mode === 'topic' && !test.topic_ids?.length) return fail('Topic-Wise Test needs selected topics.')
      const { error: publishError } = await admin.from('mock_tests').update({ is_published: true }).eq('id', test.id)
      if (publishError) return fail('Mock Test could not be published.', 500)
      return NextResponse.json({ ok: true, published: true }, { headers: { 'Cache-Control': 'no-store' } })
    }
    const { data: test, error: testError } = await admin.from('live_tests').select('id,test_date,duration_minutes,total_questions,status').eq('id', body.id).maybeSingle()
    if (testError || !test) return fail('Live Test not found.', 404)
    const [questions, departments, subjects] = await Promise.all([
      admin.from('live_questions').select('id', { count: 'exact', head: true }).eq('live_test_id', test.id),
      admin.from('live_test_department_map').select('job_category_id').eq('live_test_id', test.id),
      admin.from('live_test_subject_map').select('subject_id').eq('live_test_id', test.id),
    ])
    if (questions.error || departments.error || subjects.error) return fail('Live Test readiness could not be verified.', 503)
    if ((questions.count || 0) !== Number(test.total_questions)) return fail(`Add exactly ${test.total_questions} questions before publishing. Current: ${questions.count || 0}.`)
    if (!departments.data?.length || !subjects.data?.length) return fail('At least one department and one subject are required before publishing.')
    if (new Date(test.test_date).getTime() <= Date.now()) return fail('Live Test start time must be in the future.')
    const { error: scheduleError } = await admin.from('live_test_schedule').upsert({ id: 1, start_at: test.test_date, duration_minutes: test.duration_minutes, is_enabled: true, updated_at: new Date().toISOString() }, { onConflict: 'id' })
    if (scheduleError) return fail('Live Test could not be published.', 500)
    return NextResponse.json({ ok: true, published: true }, { headers: { 'Cache-Control': 'no-store' } })
  }
  const title = String(body.title || '').trim()
  const examName = String(body.exam_name || '').trim()
  const duration = Number(body.duration_minutes)
  const totalQuestions = Number(body.total_questions)
  const departmentIds = body.department_ids
  let subjectIds = body.subject_ids
  const languages = body.languages
  if (title.length < 3 || title.length > 160) return fail('Test title must be 3 to 160 characters.')
  if (!Number.isInteger(duration) || duration < 1 || duration > 600) return fail('Duration must be 1 to 600 minutes.')
  if (!Number.isInteger(totalQuestions) || totalQuestions < 1 || totalQuestions > 500) return fail('Question count must be 1 to 500.')
  if (!validIds(departmentIds) || departmentIds.length < 1) return fail('Select at least one department.')
  if (!validIds(subjectIds)) return fail('Invalid subject selection.')
  if (kind === 'live' || (kind === 'mock' && body.mode === 'full')) {
    const { data: allSubjects, error: subjectError } = await admin.from('mock_subjects').select('id')
    if (subjectError) return fail('Subject catalogue could not be loaded.', 500)
    subjectIds = (allSubjects || []).map(subject => subject.id)
  }
  if (subjectIds.length < 1) return fail('Add subjects before creating this test.')
  if (!validLanguages(languages)) return fail('Select English, Hindi, or both.')
  if (kind === 'mock' && !['full', 'subject', 'topic'].includes(body.mode)) return fail('Choose a valid Mock Test mode.')
  if (kind === 'live' && !body.test_date) return fail('Select the exact Live Test date and time.')
  if (kind === 'live' && !Number.isFinite(new Date(body.test_date).getTime())) return fail('Invalid Live Test date and time.')

  let topicIds = []
  if (kind === 'mock') {
    if (body.mode === 'full' && (body.topic_ids?.length || 0)) return fail('Full Test automatically includes all subjects and topics.')
    if (body.mode === 'subject' && subjectIds.length !== 1) return fail('Subject Test requires exactly one subject.')
    if (body.mode === 'topic' && subjectIds.length !== 1) return fail('Topic-Wise Test requires exactly one subject.')
    if (body.mode === 'topic' && (!validIds(body.topic_ids) || body.topic_ids.length < 1)) return fail('Select one or more topics.')
    if (body.mode === 'subject') {
      const { data, error: topicError } = await admin.from('mock_topics').select('id').eq('subject_id', subjectIds[0])
      if (topicError) return fail('Subject topics could not be loaded.', 500)
      topicIds = (data || []).map(row => row.id)
    }
    if (body.mode === 'topic') {
      const { data, error: topicError } = await admin.from('mock_topics').select('id').eq('subject_id', subjectIds[0]).in('id', body.topic_ids)
      if (topicError || data.length !== body.topic_ids.length) return fail('One or more selected topics do not belong to this subject.')
      topicIds = body.topic_ids
    }
  }
  const id = typeof body.id === 'string' && UUID.test(body.id) ? body.id : null
  const common = {
    title, exam_name: examName || null, duration_minutes: duration, total_questions: totalQuestions,
    subject_ids: subjectIds, languages, instructions: String(body.instructions || '').trim().slice(0, 10000),
    instructions_locked: body.instructions_locked !== false,
  }
  let saved
  if (kind === 'mock') {
    const row = { ...common, is_published: false, total_marks: Math.max(1, Number(body.total_marks) || 100), mode: body.mode, topic_ids: topicIds, test_type: 'category', exam_slug: String(body.exam_slug || '').trim().toLowerCase().replace(/[^a-z0-9_]+/g, '_') || null }
    const result = id ? await admin.from('mock_tests').update(row).eq('id', id).select('id').single() : await admin.from('mock_tests').insert(row).select('id').single()
    if (result.error) return fail('Mock Test could not be saved.', 500)
    saved = result.data
    const { error: clearError } = await admin.from('mock_test_department_map').delete().eq('mock_test_id', saved.id)
    if (clearError) return fail('Test saved but department mapping failed. Please reopen and retry.', 500)
    const { error: mapError } = await admin.from('mock_test_department_map').insert(departmentIds.map(job_category_id => ({ mock_test_id: saved.id, job_category_id })))
    if (mapError) return fail('Test saved but department mapping failed. Please reopen and retry.', 500)
  } else {
    const row = { ...common, test_date: new Date(body.test_date).toISOString(), status: body.status === 'draft' ? 'draft' : 'upcoming' }
    const result = id ? await admin.from('live_tests').update(row).eq('id', id).select('id').single() : await admin.from('live_tests').insert(row).select('id').single()
    if (result.error) return fail('Live Test could not be saved.', 500)
    saved = result.data
    const { error: clearDepartments } = await admin.from('live_test_department_map').delete().eq('live_test_id', saved.id)
    const { error: clearSubjects } = await admin.from('live_test_subject_map').delete().eq('live_test_id', saved.id)
    if (clearDepartments || clearSubjects) return fail('Test saved but mapping reset failed. Please reopen and retry.', 500)
    const [departmentResult, subjectResult] = await Promise.all([
      admin.from('live_test_department_map').insert(departmentIds.map(job_category_id => ({ live_test_id: saved.id, job_category_id }))),
      admin.from('live_test_subject_map').insert(subjectIds.map(subject_id => ({ live_test_id: saved.id, subject_id }))),
    ])
    if (departmentResult.error || subjectResult.error) return fail('Test saved but mapping could not be completed. Please reopen and retry.', 500)
    const { error: scheduleError } = await admin.from('live_test_schedule').upsert({ id: 1, start_at: row.test_date, duration_minutes: duration, is_enabled: false, updated_at: new Date().toISOString() }, { onConflict: 'id' })
    if (scheduleError) return fail('Live Test saved but its public schedule could not be updated.', 500)
  }
  return NextResponse.json({ ok: true, id: saved.id }, { headers: { 'Cache-Control': 'no-store' } })
}
