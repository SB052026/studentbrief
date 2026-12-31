import { randomUUID } from 'node:crypto'
import { NextResponse } from 'next/server'
import { createClient as createServerClient } from '@/lib/supabase/server'
import { createClient as createAdminClient } from '@supabase/supabase-js'
import { isAdminUser } from '@/lib/auth/admin'
import { createBoundedFetch } from '@/lib/supabase/boundedFetch'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
const BUCKET = 'question-images'
const MAX_BYTES = 5 * 1024 * 1024
const MIME_EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }

function reply(data, status = 200) {
  return NextResponse.json(data, { status, headers: { 'Cache-Control': 'no-store' } })
}
function serviceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) return null
  return createAdminClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }, global: { fetch: createBoundedFetch() } })
}
async function requireAdmin(request) {
  const origin = request.headers.get('origin')
  if (!origin || origin !== new URL(request.url).origin) return false
  const session = await createServerClient()
  const { data: { user }, error } = await session.auth.getUser()
  return !error && isAdminUser(user)
}
export async function POST(request) {
  if (!(await requireAdmin(request))) return reply({ ok: false, error: 'Admin access required.' }, 403)
  const admin = serviceClient()
  if (!admin) return reply({ ok: false, error: 'Image service unavailable.' }, 503)
  let form
  try { form = await request.formData() } catch { return reply({ ok: false, error: 'Invalid upload.' }, 400) }
  const file = form.get('file')
  if (!file || typeof file.arrayBuffer !== 'function') return reply({ ok: false, error: 'Image file required.' }, 400)
  if (!MIME_EXT[file.type] || file.size < 1 || file.size > MAX_BYTES) return reply({ ok: false, error: 'Use JPG, PNG or WebP up to 5 MB.' }, 400)
  const path = `questions/${randomUUID()}.${MIME_EXT[file.type]}`
  const { error } = await admin.storage.from(BUCKET).upload(path, Buffer.from(await file.arrayBuffer()), { contentType: file.type, upsert: false, cacheControl: '31536000' })
  if (error) return reply({ ok: false, error: 'Image upload failed.' }, 500)
  const { data } = admin.storage.from(BUCKET).getPublicUrl(path)
  return reply({ ok: true, url: data.publicUrl })
}
export async function DELETE(request) {
  if (!(await requireAdmin(request))) return reply({ ok: false, error: 'Admin access required.' }, 403)
  const admin = serviceClient()
  if (!admin) return reply({ ok: false, error: 'Image service unavailable.' }, 503)
  let body
  try { body = await request.json() } catch { return reply({ ok: false, error: 'Invalid request.' }, 400) }
  if (typeof body?.url !== 'string') return reply({ ok: false, error: 'Invalid image reference.' }, 400)
  let parsed
  try { parsed = new URL(body.url) } catch { return reply({ ok: false, error: 'Invalid image reference.' }, 400) }
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL
  if (!base || parsed.origin !== new URL(base).origin) return reply({ ok: false, error: 'Image is outside the managed bucket.' }, 400)
  const marker = `/storage/v1/object/public/${BUCKET}/`
  const index = parsed.pathname.indexOf(marker)
  if (index < 0) return reply({ ok: false, error: 'Image is outside the managed bucket.' }, 400)
  const path = decodeURIComponent(parsed.pathname.slice(index + marker.length))
  if (!path || path.startsWith('/') || path.includes('..')) return reply({ ok: false, error: 'Invalid image path.' }, 400)
  const { error } = await admin.storage.from(BUCKET).remove([path])
  if (error) return reply({ ok: false, error: 'Image could not be permanently deleted.' }, 500)
  return reply({ ok: true, deleted: true })
}
