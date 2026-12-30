import { NextResponse } from 'next/server'
import { createClient as createSupabaseClient } from '@supabase/supabase-js'
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
const MAX_FILE = 4 * 1024 * 1024
const reply = (data, status = 200) => NextResponse.json(data, { status, headers: { 'Cache-Control': 'no-store' } })
function sameOrigin(request) {
  const origin = request.headers.get('origin'), host = request.headers.get('x-forwarded-host') || request.headers.get('host')
  if (!origin || !host) return false
  try { return new URL(origin).host.toLowerCase() === host.toLowerCase() } catch { return false }
}
export async function POST(request) {
  if (!sameOrigin(request)) return reply({ ok: false, error: 'Invalid request origin.' }, 403)
  if (Number(request.headers.get('content-length') || 0) > MAX_FILE + 65536) return reply({ ok: false, error: 'Upload exceeds 5 MB.' }, 413)
  const form = await request.formData().catch(() => null)
  if (!form) return reply({ ok: false, error: 'Invalid application form.' }, 400)
  if (String(form.get('website') || '').trim()) return reply({ ok: true })
  const careerId = String(form.get('career_id') || ''), name = String(form.get('name') || '').trim()
  const mobile = String(form.get('mobile') || '').replace(/[\s()-]/g, ''), email = String(form.get('email') || '').trim().toLowerCase()
  const skills = String(form.get('skills') || '').trim(), city = String(form.get('city') || '').trim(), experience = String(form.get('experience') || '').trim(), gender = String(form.get('gender') || '')
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(careerId)) return reply({ ok: false, error: 'Invalid vacancy.' }, 400)
  if (name.length < 2 || name.length > 100 || !/^\+?[0-9]{10,15}$/.test(mobile) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || !['Male','Female','Other'].includes(gender) || !city || city.length > 120 || skills.length > 2000 || experience.length > 200) return reply({ ok: false, error: 'Please check the application details.' }, 400)
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) return reply({ ok: false, error: 'Application service unavailable.' }, 503)
  const db = createSupabaseClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
  const { data: vacancy, error: vacancyError } = await db.from('careers').select('id,is_active,last_date').eq('id', careerId).maybeSingle()
  if (vacancyError || !vacancy || !vacancy.is_active || (vacancy.last_date && vacancy.last_date < new Date().toISOString().slice(0,10))) return reply({ ok: false, error: 'This vacancy is no longer accepting applications.' }, 410)
  const file = form.get('resume')
  let resumePath = null
  if (file && typeof file === 'object' && file.size > 0) {
    if (file.size > MAX_FILE || file.type !== 'application/pdf' || !file.name?.toLowerCase().endsWith('.pdf')) return reply({ ok: false, error: 'Resume must be PDF, up to 5 MB.' }, 400)
    const bytes = Buffer.from(await file.arrayBuffer())
    if (bytes.length < 5 || bytes.subarray(0,5).toString('ascii') !== '%PDF-') return reply({ ok: false, error: 'Invalid PDF file.' }, 400)
    resumePath = `${careerId}/${crypto.randomUUID()}.pdf`
    const { error } = await db.storage.from('career-resumes').upload(resumePath, bytes, { contentType: 'application/pdf', upsert: false })
    if (error) return reply({ ok: false, error: 'Resume upload failed.' }, 500)
  }
  const { error } = await db.from('career_applications').insert({ career_id: careerId, applicant_name: name, mobile, email, gender, skills, city, experience, resume_path: resumePath })
  if (error) {
    if (resumePath) await db.storage.from('career-resumes').remove([resumePath])
    return reply({ ok: false, error: 'Application could not be submitted.' }, 500)
  }
  return reply({ ok: true })
}