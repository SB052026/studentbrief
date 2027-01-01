import { NextResponse } from 'next/server'
import { createClient as createServerSupabaseClient } from '@/lib/supabase/server'
import { createClient as createAdminClient } from '@supabase/supabase-js'
import { isAdminUser } from '@/lib/auth/admin'
import { createBoundedFetch } from '@/lib/supabase/boundedFetch'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const FIELDS = [
  'question', 'option_a', 'option_b', 'option_c', 'option_d',
  'correct_option', 'explanation', 'question_image',
  'option_a_image', 'option_b_image', 'option_c_image', 'option_d_image', 'explanation_image',
]
const PYP_METADATA_FIELDS = ['category', 'topic', 'exam', 'shift', 'date', 'year']
const MAX_TEXT = 12000
const MAX_ROWS = 500


const IMAGE_FIELDS = ['question_image', 'option_a_image', 'option_b_image', 'option_c_image', 'option_d_image', 'explanation_image']
function imageUrls(row) {
  const urls = IMAGE_FIELDS.map(field => row?.[field]).filter(value => typeof value === 'string' && value)
  const hindi = row?.translations?.hi
  if (hindi && typeof hindi === 'object') {
    for (const field of IMAGE_FIELDS) if (typeof hindi[field] === 'string' && hindi[field]) urls.push(hindi[field])
  }
  return [...new Set(urls)]
}

async function permanentlyDeleteReplacedImages(admin, previous, next) {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL
  if (!base || !previous) return
  const nextUrls = new Set(imageUrls(next))
  const paths = []
  for (const oldUrl of imageUrls(previous)) {
    if (nextUrls.has(oldUrl)) continue
    try {
      const parsed = new URL(oldUrl)
      if (parsed.origin !== new URL(base).origin) continue
      const marker = '/storage/v1/object/public/question-images/'
      const at = parsed.pathname.indexOf(marker)
      if (at < 0) continue
      const path = decodeURIComponent(parsed.pathname.slice(at + marker.length))
      if (path && !path.startsWith('/') && !path.includes('..')) paths.push(path)
    } catch {}
  }
  if (paths.length) {
    const { error } = await admin.storage.from('question-images').remove([...new Set(paths)])
    if (error) throw new Error('Question image cleanup failed.')
  }
}

function fail(message, status = 400) {
  return NextResponse.json({ ok: false, error: message }, {
    status,
    headers: { 'Cache-Control': 'no-store' },
  })
}

function sanitizeQuestion(row, parentField, parentId, includePypMetadata = false) {
  if (!row || typeof row !== 'object' || Array.isArray(row)) return null
  if (typeof row.question !== 'string' || row.question.length > MAX_TEXT) return null
  const clean = { [parentField]: parentId, question: row.question }
  for (const field of FIELDS) {
    if (field === 'question') continue
    const value = row[field]
    if (value === undefined || value === null || value === '') {
      clean[field] = null
      continue
    }
    if (typeof value !== 'string' || value.length > MAX_TEXT) return null
    if (field === 'correct_option' && !/^[ABCD]$/.test(value.toUpperCase())) return null
    if (field.endsWith('_image') && !/^https:\/\//i.test(value)) return null
    clean[field] = field === 'correct_option' ? value.toUpperCase() : value
  }
  if (parentField === 'mock_test_id') {
    if (typeof row.subject_id !== 'string' || !UUID_RE.test(row.subject_id)) return null
    clean.subject_id = row.subject_id
    if (row.topic_id !== undefined && row.topic_id !== null && row.topic_id !== '') {
      if (typeof row.topic_id !== 'string' || !UUID_RE.test(row.topic_id)) return null
      clean.topic_id = row.topic_id
    } else clean.topic_id = null
  }
  if (row.translations !== undefined && row.translations !== null) {
    if (typeof row.translations !== 'object' || Array.isArray(row.translations) || JSON.stringify(row.translations).length > 50000) return null
    const translations = {}
    for (const language of ['en', 'hi']) {
      const translated = row.translations[language]
      if (translated === undefined) continue
      if (!translated || typeof translated !== 'object' || Array.isArray(translated)) return null
      translations[language] = {}
      for (const field of ['question', 'option_a', 'option_b', 'option_c', 'option_d', 'explanation', ...IMAGE_FIELDS]) {
        const value = translated[field]
        if (value === undefined || value === null || value === '') continue
        if (typeof value !== 'string' || value.length > (field.endsWith('_image') ? 2048 : MAX_TEXT)) return null
        if (field.endsWith('_image') && !/^https:\/\//i.test(value)) return null
        translations[language][field] = value
      }
    }
    clean.translations = translations
  }
  if (includePypMetadata) {
    for (const field of PYP_METADATA_FIELDS) {
      const value = row[field]
      if (value === undefined || value === null || value === '') { clean[field] = null; continue }
      if (typeof value !== 'string' || value.length > 160) return null
      clean[field] = value.trim()
    }
  }
  return clean
}

async function invalidatePublishedParent(admin, kind, parentId) {
  if (!parentId) return
  if (kind === 'mock') {
    await admin.from('mock_tests').update({ is_published: false }).eq('id', parentId)
    return
  }
  if (kind === 'live') {
    const { data: test } = await admin.from('live_tests').select('test_date').eq('id', parentId).maybeSingle()
    if (!test?.test_date) return
    const { data: schedule } = await admin.from('live_test_schedule').select('start_at').eq('id', 1).maybeSingle()
    if (schedule?.start_at === test.test_date) {
      await admin.from('live_test_schedule').update({ is_enabled: false, updated_at: new Date().toISOString() }).eq('id', 1)
    }
  }
}

async function validateMockQuestionTags(admin, testId, rows) {
  const { data: test, error } = await admin.from('mock_tests').select('mode,subject_ids,topic_ids').eq('id', testId).maybeSingle()
  if (error || !test) return 'Mock Test not found.'
  const subjectIds = new Set(test.subject_ids || [])
  const topicIds = [...new Set(rows.map(row => row.topic_id).filter(Boolean))]
  if (rows.some(row => !subjectIds.has(row.subject_id))) return 'Each question must belong to a subject selected for this Mock Test.'
  if (test.mode === 'topic' && rows.some(row => !row.topic_id || !(test.topic_ids || []).includes(row.topic_id))) return 'Each Topic-Wise question must use one of the topics selected for this test.'
  if (topicIds.length) {
    const { data: topics, error: topicError } = await admin.from('mock_topics').select('id,subject_id').in('id', topicIds)
    if (topicError || (topics || []).length !== topicIds.length) return 'One or more question topics are invalid.'
    const topicSubjects = new Map(topics.map(topic => [topic.id, topic.subject_id]))
    if (rows.some(row => row.topic_id && topicSubjects.get(row.topic_id) !== row.subject_id)) return 'Question topic must belong to the selected question subject.'
  }
  return null
}

export async function POST(request) {
  const origin = request.headers.get('origin')
  const host = request.headers.get('x-forwarded-host') || request.headers.get('host')
  if (!origin || !host) return fail('Invalid request origin.', 403)
  try {
    if (new URL(origin).host.toLowerCase() !== host.toLowerCase()) return fail('Cross-origin request blocked.', 403)
  } catch {
    return fail('Invalid request origin.', 403)
  }

  const length = Number(request.headers.get('content-length') || 0)
  if (length > 1024 * 1024) return fail('Request is too large.', 413)

  let body
  try {
    const raw = await request.text()
    if (raw.length > 1024 * 1024) return fail('Request is too large.', 413)
    body = JSON.parse(raw)
  } catch {
    return fail('Invalid JSON request.')
  }

  const sessionClient = await createServerSupabaseClient()
  const { data: { user }, error: authError } = await sessionClient.auth.getUser()
  if (authError || !isAdminUser(user)) {
    return fail('Admin access required.', 403)
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!supabaseUrl || !serviceRoleKey) {
    console.error('Admin question API credentials are not configured.')
    return fail('Admin question service is unavailable.', 503)
  }

  const admin = createAdminClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: createBoundedFetch() },
  })

  const kind = body?.kind
  const config = kind === 'mock'
    ? { table: 'mock_questions', parentField: 'mock_test_id' }
    : kind === 'live'
      ? { table: 'live_questions', parentField: 'live_test_id' }
      : kind === 'pyp'
      ? { table: 'pyp_questions', parentField: 'pyp_id' }
      : null
  if (!config) return fail('Invalid question type.')

  const { table, parentField } = config
  const action = body?.action

  if (action === 'delete_parent') {
    if (typeof body.parentId !== 'string' || !UUID_RE.test(body.parentId)) return fail('Invalid test reference.')
    const parentTable = kind === 'mock' ? 'mock_tests' : kind === 'live' ? 'live_tests' : 'pyp'
    const { data: parent, error: parentError } = await admin.from(parentTable).select('id' + (kind === 'live' ? ',test_date' : '')).eq('id', body.parentId).maybeSingle()
    if (parentError || !parent) return fail('Test not found.', 404)

    if (kind === 'mock' || kind === 'live') {
      const guardedTables = kind === 'mock'
        ? [{ table: 'test_engine_attempts', field: 'mock_test_id' }, { table: 'mock_test_attempts', field: 'test_id' }]
        : [
            { table: 'test_engine_attempts', field: 'live_test_id' },
            { table: 'live_test_submissions', field: 'live_test_id' },
            { table: 'live_test_attempts', field: 'live_test_id' },
            { table: 'live_payments', field: 'test_id' },
            { table: 'live_sessions', field: 'test_id' },
            { table: 'leaderboard', field: 'test_id' },
            { table: 'rewards', field: 'test_id' },
          ]
      for (const guard of guardedTables) {
        const { count, error } = await admin.from(guard.table).select('id', { count: 'exact', head: true }).eq(guard.field, body.parentId)
        if (error) return fail('Related test records could not be verified. No data was changed.', 503)
        if (count) return fail('This test has existing attempts, registrations, payments or result records. Deletion is blocked to protect that data.', 409)
      }
    }

    const { data: existingRows, error: lookupError } = await admin.from(table).select([...IMAGE_FIELDS, 'translations'].join(',')).eq(parentField, body.parentId)
    if (lookupError) return fail('Test questions could not be verified. No data was changed.', 500)
    try {
      for (const row of existingRows || []) await permanentlyDeleteReplacedImages(admin, row, null)
    } catch {
      return fail('Question images could not be permanently deleted. No database rows were changed.', 500)
    }

    const { error: questionDeleteError } = await admin.from(table).delete().eq(parentField, body.parentId)
    if (questionDeleteError) return fail('Question rows could not be deleted. Parent test was kept.', 500)

    const mapTables = kind === 'mock'
      ? [{ table: 'mock_test_department_map', field: 'mock_test_id' }]
      : kind === 'live'
        ? [{ table: 'live_test_department_map', field: 'live_test_id' }, { table: 'live_test_subject_map', field: 'live_test_id' }]
        : [{ table: 'pyp_department_map', field: 'pyp_id' }]
    for (const map of mapTables) {
      const { error } = await admin.from(map.table).delete().eq(map.field, body.parentId)
      if (error) return fail('Question rows were deleted, but a test mapping could not be removed. Retry admin cleanup.', 500)
    }

    if (kind === 'live') {
      const { data: schedule } = await admin.from('live_test_schedule').select('start_at').eq('id', 1).maybeSingle()
      if (schedule?.start_at === parent.test_date) {
        const { error } = await admin.from('live_test_schedule').update({ is_enabled: false, updated_at: new Date().toISOString() }).eq('id', 1)
        if (error) return fail('Questions were deleted, but the live schedule could not be disabled. Parent test was kept.', 500)
      }
    }

    const { error: parentDeleteError } = await admin.from(parentTable).delete().eq('id', body.parentId)
    if (parentDeleteError) return fail('Question rows and files were deleted, but the parent test could not be deleted. Retry after resolving its database dependency.', 409)
    return NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } })
  }

  if (action === 'list') {
    if (typeof body.parentId !== 'string' || !UUID_RE.test(body.parentId)) return fail('Invalid paper reference.')
    const { data, error } = await admin.from(table).select('*').eq(parentField, body.parentId).order('created_at')
    if (error) {
      console.error('Admin question list failed:', error.message)
      return fail('Questions could not be loaded.', 500)
    }
    return NextResponse.json({ ok: true, questions: data || [] }, { headers: { 'Cache-Control': 'no-store' } })
  }

  if (action === 'create' || action === 'bulk_create') {
    if (typeof body.parentId !== 'string' || !UUID_RE.test(body.parentId)) return fail('Invalid paper reference.')
    const rows = action === 'create' ? [body.question] : body.questions
    if (!Array.isArray(rows) || rows.length < 1 || rows.length > MAX_ROWS) return fail('Invalid question batch size.')
    const cleanRows = rows.map(row => sanitizeQuestion(row, parentField, body.parentId, kind === 'pyp'))
    if (cleanRows.some(row => !row)) return fail('Question data is invalid or exceeds the allowed size.')
    if (kind === 'mock') { const tagError = await validateMockQuestionTags(admin, body.parentId, cleanRows); if (tagError) return fail(tagError) }
    const { error, data } = await admin.from(table).insert(cleanRows).select('id')
    if (error) {
      try { for (const row of cleanRows) await permanentlyDeleteReplacedImages(admin, row, null) } catch {}
      console.error('Admin question insert failed:', error.message)
      return fail('Questions could not be saved.', 500)
    }
    await invalidatePublishedParent(admin, kind, body.parentId)
    return NextResponse.json({ ok: true, inserted: data?.length || cleanRows.length }, { headers: { 'Cache-Control': 'no-store' } })
  }

  if (action === 'update') {
    if (typeof body.id !== 'string' || !UUID_RE.test(body.id) || typeof body.parentId !== 'string' || !UUID_RE.test(body.parentId)) return fail('Invalid question reference.')
    const clean = sanitizeQuestion(body.question, parentField, body.parentId, kind === 'pyp')
    if (!clean) return fail('Question data is invalid or exceeds the allowed size.')
    if (kind === 'mock') { const tagError = await validateMockQuestionTags(admin, body.parentId, [clean]); if (tagError) return fail(tagError) }
    delete clean[parentField]
    const { data: previous, error: previousError } = await admin.from(table).select([...IMAGE_FIELDS, 'translations'].join(',')).eq('id', body.id).eq(parentField, body.parentId).maybeSingle()
    if (previousError || !previous) return fail('Question could not be found.', 404)
    try { await permanentlyDeleteReplacedImages(admin, previous, clean) } catch {
      console.error('Question image cleanup failed before update.')
      return fail('Old question image could not be permanently deleted; no database change was made.', 500)
    }
    const { error } = await admin.from(table).update(clean).eq('id', body.id).eq(parentField, body.parentId)
    if (error) { console.error('Admin question update failed:', error.message); return fail('Question could not be updated. The replaced image was already permanently deleted.', 500) }
    await invalidatePublishedParent(admin, kind, body.parentId)
    return NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } })
  }

  if (action === 'delete') {
    if (typeof body.id !== 'string' || !UUID_RE.test(body.id)) return fail('Invalid question reference.')
    const { data: existingQuestion } = await admin.from(table).select([parentField, ...IMAGE_FIELDS, 'translations'].join(',')).eq('id', body.id).maybeSingle()
    try { await permanentlyDeleteReplacedImages(admin, existingQuestion, null) } catch {
      console.error('Question image cleanup failed before delete.')
      return fail('Question images could not be permanently deleted; no database change was made.', 500)
    }
    const { error } = await admin.from(table).delete().eq('id', body.id)
    if (error) {
      console.error('Admin question delete failed:', error.message)
      return fail('Question could not be deleted. Its image files were already permanently deleted.', 500)
    }
    await invalidatePublishedParent(admin, kind, existingQuestion?.[parentField])
    return NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } })
  }

  if (action === 'delete_by_parent') {
    if (typeof body.parentId !== 'string' || !UUID_RE.test(body.parentId)) return fail('Invalid paper reference.')
    const { data: existingRows, error: lookupError } = await admin.from(table).select([...IMAGE_FIELDS, 'translations'].join(',')).eq(parentField, body.parentId)
    if (lookupError) return fail('Questions could not be verified.', 500)
    try { for (const row of (existingRows || [])) await permanentlyDeleteReplacedImages(admin, row, null) } catch {
      console.error('Question image cleanup failed before bulk delete.')
      return fail('Question images could not be permanently deleted; no database change was made.', 500)
    }
    const { error } = await admin.from(table).delete().eq(parentField, body.parentId)
    if (error) {
      console.error('Admin question cleanup failed:', error.message)
      return fail('Questions could not be deleted. Their image files were already permanently deleted.', 500)
    }
    await invalidatePublishedParent(admin, kind, body.parentId)
    return NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } })
  }

  return fail('Unsupported action.')
}
