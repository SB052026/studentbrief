import { NextResponse } from 'next/server'
import { createClient as createSupabaseClient } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/server'
import { isAdminUser } from '@/lib/auth/admin'
import { createBoundedFetch } from '@/lib/supabase/boundedFetch'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const headers = {
  'Cache-Control': 'private, no-store, max-age=0',
  'X-Content-Type-Options': 'nosniff',
  'Vary': 'Cookie',
}

function csvCell(value) {
  let text = value === null || value === undefined ? '' : String(value)
  if (/^[\u0000-\u0020]*[=+\-@]/.test(text)) text = "'" + text
  return '"' + text.replace(/"/g, '""') + '"'
}

async function getAdminClient() {
  const session = await createClient()
  const { data: { user }, error } = await session.auth.getUser()
  if (error || !isAdminUser(user)) return { error: NextResponse.json({ ok: false, error: 'Admin access required.' }, { status: 403, headers }) }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) return { error: NextResponse.json({ ok: false, error: 'Student list service unavailable.' }, { status: 503, headers }) }

  return {
    admin: createSupabaseClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: { fetch: createBoundedFetch() },
    }),
  }
}

export async function GET(request) {
  const origin = request.headers.get('origin')
  const fetchSite = request.headers.get('sec-fetch-site')
  if ((origin && origin !== new URL(request.url).origin) || fetchSite === 'cross-site') {
    return NextResponse.json({ ok: false, error: 'Invalid request origin.' }, { status: 403, headers })
  }

  const { admin, error } = await getAdminClient()
  if (error) return error

  const rows = []
  const pageSize = 1000
  for (let offset = 0; ; offset += pageSize) {
    const { data, error: queryError } = await admin
      .from('live_test_registrations')
      .select('name,mobile,city,age')
      .order('registered_at', { ascending: false })
      .range(offset, offset + pageSize - 1)

    if (queryError) {
      return NextResponse.json({ ok: false, error: 'Live Test student list could not be loaded.' }, { status: 500, headers })
    }

    rows.push(...(data || []))
    if (!data || data.length < pageSize) break
  }

  const format = new URL(request.url).searchParams.get('format')
  if (format === 'csv') {
    const lines = [
      ['Student Name', 'Mobile Number', 'City', 'Age'].map(csvCell).join(','),
      ...rows.map(row => [row.name, row.mobile, row.city, row.age].map(csvCell).join(',')),
    ]
    return new NextResponse('\uFEFF' + lines.join('\r\n'), {
      status: 200,
      headers: {
        ...headers,
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="live-test-students.csv"',
      },
    })
  }

  return NextResponse.json({ ok: true, students: rows }, { headers })
}
