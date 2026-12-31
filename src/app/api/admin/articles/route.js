import { NextResponse } from 'next/server'
import { createClient as createSupabaseClient } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/server'
import { isAdminUser } from '@/lib/auth/admin'
import { createBoundedFetch } from '@/lib/supabase/boundedFetch'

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
    ? createSupabaseClient(url, key, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: createBoundedFetch() } })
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
const ARTICLE_COLUMNS = 'id,title,description,image_url,video_url,link,order_no,is_active,created_at'
const IMAGE_BUCKET = 'question-images'

function getManagedImagePath(value) {
  if (typeof value !== 'string' || !value) return null
  try {
    const fileUrl = new URL(value)
    const projectUrl = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL)
    const prefix = `/storage/v1/object/public/${IMAGE_BUCKET}/`
    if (fileUrl.origin !== projectUrl.origin || !fileUrl.pathname.startsWith(prefix)) return null
    const path = decodeURIComponent(fileUrl.pathname.slice(prefix.length))
    if (!path || path.startsWith('/') || path.split('/').some(part => !part || part === '.' || part === '..')) return null
    return path
  } catch {
    return null
  }
}

async function removeUnusedArticleFile(db, articleId, filePath) {
  if (!filePath) return true
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await db.from('articles').select('id,image_url,video_url')
      .neq('id', articleId).range(offset, offset + 999)
    if (error) return false
    if ((data || []).some(row =>
      getManagedImagePath(row.image_url) === filePath ||
      getManagedImagePath(row.video_url) === filePath
    )) return true
    if (!data || data.length < 1000) break
  }

  const { error: removeError } = await db.storage.from(IMAGE_BUCKET).remove([filePath])
  if (removeError) return false

  const slash = filePath.lastIndexOf('/')
  const folder = slash >= 0 ? filePath.slice(0, slash) : ''
  const filename = slash >= 0 ? filePath.slice(slash + 1) : filePath
  const { data: remaining, error: verifyError } = await db.storage.from(IMAGE_BUCKET)
    .list(folder, { search: filename, limit: 100 })
  return !verifyError && !(remaining || []).some(file => file.name === filename)
}

export async function GET() {
  if (!(await authorize())) return reply({ ok: false, error: 'Admin access required.' }, 403)

  // The articles table intentionally grants public SELECT through RLS.
  // Read with the authenticated session client; reserve service-role access for mutations.
  const session = await createClient()
  const { data, error } = await session.from('articles').select(ARTICLE_COLUMNS)
    .order('order_no', { ascending: true }).order('created_at', { ascending: false })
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
    const { data: existing, error: lookupError } = await db.from('articles')
      .select('id,image_url,video_url').eq('id', body.id).maybeSingle()
    if (lookupError) return reply({ ok: false, error: 'Article could not be verified.' }, 500)
    if (!existing) return reply({ ok: false, error: 'Article not found.' }, 404)

    const filePaths = [...new Set([existing.image_url, existing.video_url]
      .map(getManagedImagePath).filter(Boolean))]
    for (const filePath of filePaths) {
      if (!(await removeUnusedArticleFile(db, existing.id, filePath))) {
        return reply({ ok: false, error: 'Associated uploaded file could not be permanently removed; article was retained.' }, 500)
      }
    }

    const { data: deleted, error } = await db.from('articles').delete()
      .eq('id', body.id).select('id').maybeSingle()
    if (error) return reply({ ok: false, error: 'Article could not be deleted.' }, 500)
    if (!deleted) return reply({ ok: false, error: 'Article not found.' }, 404)

    const { count, error: verifyError } = await db.from('articles')
      .select('id', { count: 'exact', head: true }).eq('id', body.id)
    if (verifyError || count !== 0) return reply({ ok: false, error: 'Article deletion could not be verified.' }, 500)
    return reply({ ok: true, id: deleted.id })
  }

  return reply({ ok: false, error: 'Unsupported action.' }, 400)
}
