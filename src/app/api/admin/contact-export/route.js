import { NextResponse } from 'next/server'
import { createClient as createServerClient } from '@/lib/supabase/server'
import { createClient as createAdminClient } from '@supabase/supabase-js'
import { isAdminUser } from '@/lib/auth/admin'
import { createBoundedFetch } from '@/lib/supabase/boundedFetch'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
function response(body, status = 200, headers = {}) {
  return new NextResponse(body, { status, headers: { 'Cache-Control': 'private, no-store, max-age=0', 'Vary': 'Cookie', 'X-Content-Type-Options': 'nosniff', ...headers } })
}
function cell(value) {
  let text = value == null ? '' : String(value)
  if (/^[\s]*[=+@-]/.test(text)) text = "'" + text
  return '"' + text.replace(/"/g, '""') + '"'
}
export async function GET(request) {
  const origin = request.headers.get('origin')
  if (origin && origin !== new URL(request.url).origin) return response('Forbidden', 403)
  const session = await createServerClient()
  const { data: { user }, error: authError } = await session.auth.getUser()
  if (authError || !isAdminUser(user)) return response('Forbidden', 403)
  const source = new URL(request.url).searchParams.get('source')
  const config = source === 'student'
    ? { table: 'users', fields: ['name','email','mobile','age','education','state','district','city','village','pincode','interested_jobs','created_at'], order: 'created_at' }
    : source === 'live'
      ? { table: 'live_test_registrations', fields: ['name','mobile','age','city','registered_at'], order: 'registered_at' }
      : null
  if (!config) return response('Invalid export source', 400)
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) return response('Export service unavailable', 503)
  const admin = createAdminClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }, global: { fetch: createBoundedFetch() } })
  if (new URL(request.url).searchParams.get('format') === 'count') {
    let countQuery = admin.from(config.table).select('id', { count: 'exact', head: true })
    if (source === 'student') countQuery = countQuery.eq('role', 'student')
    const { count, error } = await countQuery
    if (error) return response('Count unavailable', 500)
    return NextResponse.json({ ok: true, count: count ?? 0 }, { headers: { 'Cache-Control': 'private, no-store, max-age=0', 'Vary': 'Cookie', 'X-Content-Type-Options': 'nosniff' } })
  }

  const rows = []
  const PAGE = 1000
  for (let from = 0; ; from += PAGE) {
    let query = admin.from(config.table).select([...config.fields, ...(source === 'student' ? ['id'] : [])].join(',')).order(config.order, { ascending: false })
    if (source === 'student') query = query.eq('role', 'student')
    const { data, error } = await query.range(from, from + PAGE - 1)
    if (error) return response('Export failed', 500)
    rows.push(...(data || []))
    if (!data || data.length < PAGE) break
    if (rows.length >= 100000) return response('Export exceeds the safe row limit', 413)
  }
  if (new URL(request.url).searchParams.get('format') === 'json') {
    const students = rows.map(row => ({ id: row.id, name: row.name, mobile: row.mobile, city: row.city, age: row.age }))
    return NextResponse.json({ ok: true, students }, { headers: { 'Cache-Control': 'private, no-store, max-age=0', 'Vary': 'Cookie', 'X-Content-Type-Options': 'nosniff' } })
  }
  const csv = [config.fields.map(cell).join(','), ...rows.map(row => config.fields.map(field => cell(row[field])).join(','))].join('\r\n')
  return response('\uFEFF' + csv, 200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${source === 'student' ? 'student-login' : 'live-test-students'}.csv"` })
}
