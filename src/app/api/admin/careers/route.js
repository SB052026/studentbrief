import { NextResponse } from 'next/server'
import { createClient as createSupabaseClient } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/server'
import { isAdminUser } from '@/lib/auth/admin'
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const BUCKET = 'career-resumes'
const reply = (data, status = 200) => NextResponse.json(data, { status, headers: { 'Cache-Control': 'no-store' } })
function serviceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY
  return url && key ? createSupabaseClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }) : null
}
async function authorize() {
  const session = await createClient()
  const { data: { user }, error } = await session.auth.getUser()
  return !error && isAdminUser(user)
}
function sameOrigin(request) {
  const origin = request.headers.get('origin'), host = request.headers.get('x-forwarded-host') || request.headers.get('host')
  if (!origin || !host) return false
  try { return new URL(origin).host.toLowerCase() === host.toLowerCase() } catch { return false }
}
const cleanText = (v, n = 2000) => typeof v === 'string' ? v.trim().slice(0, n) : ''
const cleanList = (v, n = 30) => Array.isArray(v) ? [...new Set(v.filter(x => typeof x === 'string').map(x => x.trim()).filter(Boolean))].slice(0, n) : []
export async function GET(request) {
  if (!(await authorize())) return reply({ ok: false, error: 'Admin access required.' }, 403)
  const db = serviceClient()
  if (!db) return reply({ ok: false, error: 'Career service unavailable.' }, 503)
  const careerId = new URL(request.url).searchParams.get('careerId')
  if (careerId) {
    if (!UUID.test(careerId)) return reply({ ok: false, error: 'Invalid vacancy.' }, 400)
    const { data, error } = await db.from('career_applications').select('id,career_id,applicant_name,mobile,email,gender,skills,city,experience,status,created_at,resume_path').eq('career_id', careerId).order('created_at', { ascending: false }).limit(500)
    if (error) return reply({ ok: false, error: 'Applicants could not be loaded.' }, 500)
    return reply({ ok: true, applicants: data || [] })
  }
  const [{ data: careers, error: careersError }, { data: settings, error: settingsError }] = await Promise.all([
    db.from('careers').select('*').order('order_no').order('created_at', { ascending: false }),
    db.from('career_settings').select('*').eq('id', true).single(),
  ])
  if (careersError || settingsError) return reply({ ok: false, error: 'Career data could not be loaded.' }, 500)
  return reply({ ok: true, careers: careers || [], settings })
}
export async function POST(request) {
  if (!sameOrigin(request)) return reply({ ok: false, error: 'Cross-origin request blocked.' }, 403)
  if (!(await authorize())) return reply({ ok: false, error: 'Admin access required.' }, 403)
  const db = serviceClient()
  if (!db) return reply({ ok: false, error: 'Career service unavailable.' }, 503)
  let body
  try { const raw = await request.text(); if (raw.length > 100000) return reply({ ok: false, error: 'Request too large.' }, 413); body = JSON.parse(raw) }
  catch { return reply({ ok: false, error: 'Invalid request.' }, 400) }
  if (body.action === 'save') {
    const title = cleanText(body.title, 160)
    if (title.length < 2) return reply({ ok: false, error: 'Job title is required.' }, 400)
    const data = {
      title, company_name: 'Student Brief',
      department: cleanText(body.department, 120) || null, location: cleanText(body.location, 180) || null,
      job_type: ['Hybrid','Work From Home','Full Time','Part Time','Remote'].includes(body.job_type) ? body.job_type : 'Full Time',
      experience: cleanText(body.experience, 120) || null, salary: cleanText(body.salary, 120) || null,
      description: cleanText(body.description, 4000) || null, requirements: cleanText(body.requirements, 4000) || null,
      work_items: cleanList(body.work_items), eligibility: cleanList(body.eligibility), education: cleanList(body.education),
      last_date: /^\d{4}-\d{2}-\d{2}$/.test(body.last_date || '') ? body.last_date : null,
      is_active: body.is_active === true, order_no: Number.isFinite(Number(body.order_no)) ? Math.max(0, Math.min(9999, Number(body.order_no))) : 0,
    }
    const query = body.id && UUID.test(body.id) ? db.from('careers').update(data).eq('id', body.id).select('*').single() : db.from('careers').insert(data).select('*').single()
    const { data: saved, error } = await query
    if (error) return reply({ ok: false, error: 'Vacancy could not be saved.' }, 500)
    return reply({ ok: true, career: saved })
  }
  if (body.action === 'delete') {
    if (!UUID.test(body.id || '')) return reply({ ok: false, error: 'Invalid vacancy.' }, 400)
    const { data: existing, error: lookupError } = await db.from('careers').select('id').eq('id', body.id).maybeSingle()
    if (lookupError) return reply({ ok: false, error: 'Vacancy could not be verified.' }, 500)
    if (!existing) return reply({ ok: false, error: 'Vacancy not found.' }, 404)
    const { data: rows, error: applicantsError } = await db.from('career_applications').select('resume_path').eq('career_id', body.id)
    if (applicantsError) return reply({ ok: false, error: 'Associated applications could not be verified.' }, 500)
    const paths = (rows || []).map(row => row.resume_path).filter(Boolean)
    for (let i = 0; i < paths.length; i += 100) {
      const { error: storageError } = await db.storage.from(BUCKET).remove(paths.slice(i, i + 100))
      if (storageError) return reply({ ok: false, error: 'Associated resumes could not be deleted; vacancy was retained.' }, 500)
    }
    const { data, error } = await db.from('careers').delete().eq('id', body.id).select('id').maybeSingle()
    if (error || !data) return reply({ ok: false, error: 'Vacancy could not be deleted.' }, 500)
    return reply({ ok: true })
  }
  if (body.action === 'settings') {
    const { data: current, error: readError } = await db.from('career_settings').select('*').eq('id', true).maybeSingle()
    if (readError) return reply({ ok: false, error: 'Company settings could not be loaded.' }, 500)
    const existing = current || { company_info: '', company_info_visible: true, work_options: [], eligibility_options: [], education_options: [] }
    const mergeOptions = (defaults, incoming, previous, excluded = []) => [...new Set([...defaults, ...cleanList(Array.isArray(incoming) ? incoming : previous, 60).filter(value => !excluded.includes(value))])].slice(0, 60)
    const patch = {
      company_info: cleanText(body.company_info ?? existing.company_info, 4000),
      company_info_locked: false,
      company_info_visible: body.company_info_visible === undefined ? existing.company_info_visible !== false : body.company_info_visible === true,
      work_options: mergeOptions(['Content writing','Research','Social media management','Teaching','Sales','Customer support'], body.work_options, existing.work_options),
      eligibility_options: mergeOptions(['Male & Female Both','Male Only','Female Only','18+'], body.eligibility_options, existing.eligibility_options, ['Age','Men','Women','Age 18+']),
      education_options: mergeOptions(['8th Pass','10th Pass','12th Pass','Graduation','Diploma'], body.education_options, existing.education_options),
      updated_at: new Date().toISOString(),
    }
    const query = current
      ? db.from('career_settings').update(patch).eq('id', true).select('*').single()
      : db.from('career_settings').insert({ id: true, ...patch }).select('*').single()
    const { data, error } = await query
    if (error) return reply({ ok: false, error: 'Company settings could not be saved.' }, 500)
    return reply({ ok: true, settings: data })
  }
  if (body.action === 'status') {
    if (!UUID.test(body.id || '') || !['Pending','Shortlisted','Rejected'].includes(body.status)) return reply({ ok: false, error: 'Invalid applicant status.' }, 400)
    const { error } = await db.from('career_applications').update({ status: body.status }).eq('id', body.id)
    if (error) return reply({ ok: false, error: 'Applicant status could not be updated.' }, 500)
    return reply({ ok: true })
  }
  if (body.action === 'delete-applicant') {
    if (!UUID.test(body.id || '')) return reply({ ok: false, error: 'Invalid applicant.' }, 400)
    const { data: applicant, error } = await db.from('career_applications').select('id,resume_path').eq('id', body.id).maybeSingle()
    if (error) return reply({ ok: false, error: 'Applicant could not be verified.' }, 500)
    if (!applicant) return reply({ ok: false, error: 'Applicant not found.' }, 404)
    if (applicant.resume_path) {
      const { error: storageError } = await db.storage.from(BUCKET).remove([applicant.resume_path])
      if (storageError) return reply({ ok: false, error: 'Resume deletion failed; record retained.' }, 500)
    }
    const { error: deleteError } = await db.from('career_applications').delete().eq('id', body.id)
    if (deleteError) return reply({ ok: false, error: 'Applicant record could not be deleted.' }, 500)
    return reply({ ok: true })
  }
  if (body.action === 'resume') {
    if (!UUID.test(body.id || '')) return reply({ ok: false, error: 'Invalid applicant.' }, 400)
    const { data: applicant, error } = await db.from('career_applications').select('resume_path').eq('id', body.id).maybeSingle()
    if (error || !applicant?.resume_path) return reply({ ok: false, error: 'Resume not found.' }, 404)
    const { data, error: signedError } = await db.storage.from(BUCKET).createSignedUrl(applicant.resume_path, 60, { download: true })
    if (signedError) return reply({ ok: false, error: 'Resume link could not be created.' }, 500)
    return reply({ ok: true, url: data.signedUrl })
  }
  return reply({ ok: false, error: 'Unsupported action.' }, 400)
}