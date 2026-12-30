import { NextResponse } from 'next/server'
import { createClient as createSupabaseClient } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/server'
import { isAdminUser } from '@/lib/auth/admin'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const reply = (data, status = 200) => NextResponse.json(data, {
  status,
  headers: { 'Cache-Control': 'no-store' },
})

function serviceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  return url && key
    ? createSupabaseClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
    : null
}

async function authorize() {
  const session = await createClient()
  const { data: { user }, error } = await session.auth.getUser()
  return !error && isAdminUser(user)
}

function sameOrigin(request) {
  const origin = request.headers.get('origin')
  const host = request.headers.get('x-forwarded-host') || request.headers.get('host')
  if (!origin || !host) return false
  try {
    return new URL(origin).host.toLowerCase() === host.toLowerCase()
  } catch {
    return false
  }
}

const cleanText = (value, max) => typeof value === 'string' ? value.trim().slice(0, max) : ''

export async function GET() {
  if (!(await authorize())) return reply({ ok: false, error: 'Admin access required.' }, 403)
  const db = serviceClient()
  if (!db) return reply({ ok: false, error: 'Articles service unavailable.' }, 503)

  const { data, error } = await db.from('articles').select('*').order('order_no').order('created_at', { ascending: false })
  if (error) return reply({ ok: false, error: 'Articles could not be loaded.' }, 500)
  return reply({ ok: true, articles: data || [] })
}

export async function POST(request) {
  if (!sameOrigin(request)) return reply({ ok: false, error: 'Cross-origin request blocked.' }, 403)
  if (!(await authorize())) return reply({ ok: false, error: 'Admin access required.' }, 403)

  const db = serviceClient()
  if (!db) return reply({ ok: false, error: 'Articles service unavailable.' }, 503)

  let body
  try {
    const raw = await request.text()
    if (raw.length > 30000) return reply({ ok: false, error: 'Request too large.' }, 413)
    body = JSON.parse(raw)
  } catch {
    return reply({ ok: false, error: 'Invalid request.' }, 400)
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) return reply({ ok: false, error: 'Invalid request.' }, 400)

  if (body.action === 'save') {
    const title = cleanText(body.title, 250)
    if (!title) return reply({ ok: false, error: 'Article title is required.' }, 400)
    if (body.id && !UUID.test(body.id)) return reply({ ok: false, error: 'Invalid article.' }, 400)

    const rawOrder = Number(body.order_no)
    const data = {
      title,
      description: cleanText(body.description, 10000) || null,
      image_url: cleanText(body.image_url, 2048) || null,
      video_url: cleanText(body.video_url, 2048) || null,
      link: cleanText(body.link, 2048) || null,
      order_no: Number.isFinite(rawOrder) ? Math.max(-2147483648, Math.min(2147483647, Math.trunc(rawOrder))) : 0,
      is_active: body.is_active === true,
    }

    const query = body.id
      ? db.from('articles').update(data).eq('id', body.id).select('*').maybeSingle()
      : db.from('articles').insert(data).select('*').single()
    const { data: article, error } = await query
    if (error) return reply({ ok: false, error: 'Article could not be saved.' }, 500)
    if (!article) return reply({ ok: false, error: 'Article not found.' }, 404)
    return reply({ ok: true, article })
  }

  if (body.action === 'delete') {
    if (!UUID.test(body.id || '')) return reply({ ok: false, error: 'Invalid article.' }, 400)
    const { data: deleted, error } = await db.from('articles').delete().eq('id', body.id).select('id').maybeSingle()
    if (error) return reply({ ok: false, error: 'Article could not be deleted.' }, 500)
    if (!deleted) return reply({ ok: false, error: 'Article not found.' }, 404)

    const { count, error: verifyError } = await db.from('articles').select('id', { count: 'exact', head: true }).eq('id', body.id)
    if (verifyError || count !== 0) return reply({ ok: false, error: 'Article deletion could not be verified.' }, 500)
    return reply({ ok: true, id: deleted.id })
  }

  return reply({ ok: false, error: 'Unsupported action.' }, 400)
}
