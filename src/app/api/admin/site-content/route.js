import { NextResponse } from 'next/server'
import { createClient as createSupabaseClient } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/server'
import { isAdminUser } from '@/lib/auth/admin'
import { createBoundedFetch } from '@/lib/supabase/boundedFetch'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const SETTING_KEYS = new Set([
  'slogan', 'logo_url', 'app_download_link', 'about_us_content',
  'contact_us_content', 'privacy_policy', 'terms_conditions', 'refund_policy',
  'contact_email', 'contact_phone', 'contact_address',
])
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

function reply(body, status = 200) {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
}

function serviceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) return null
  return createSupabaseClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: createBoundedFetch() },
  })
}

function safeLogoPath(value) {
  if (typeof value !== 'string' || !value) return null
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:' || url.hostname !== 'baccijzgsxiuyuyiqdgm.supabase.co') return null
    const prefix = '/storage/v1/object/public/site-assets/'
    if (!url.pathname.startsWith(prefix)) return null
    const path = decodeURIComponent(url.pathname.slice(prefix.length))
    if (!path || path.split('/').some(part => part === '..' || part === '.')) return null
    return path
  } catch {
    return null
  }
}

function validHttpsUrl(value) {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && Boolean(url.hostname)
  } catch {
    return false
  }
}

export async function POST(request) {
  const origin = request.headers.get('origin')
  if (!origin || origin !== new URL(request.url).origin) return reply({ error: 'Invalid request origin.' }, 403)

  const session = await createClient()
  const { data: { user }, error: authError } = await session.auth.getUser()
  if (authError || !isAdminUser(user)) return reply({ error: 'Admin access required.' }, 403)

  let body
  try { body = await request.json() } catch { return reply({ error: 'Invalid request body.' }, 400) }
  const db = serviceClient()
  if (!db) return reply({ error: 'Settings service is unavailable.' }, 503)

  if (body?.action === 'setting.save' || body?.action === 'setting.delete') {
    const key = String(body.key || '')
    if (!SETTING_KEYS.has(key)) return reply({ error: 'Unsupported setting.' }, 400)
    if (body.action === 'setting.save') {
      const value = String(body.value ?? '')
      if (value.length > 20000) return reply({ error: 'Setting is too long.' }, 400)
      if (key === 'logo_url' && value && !safeLogoPath(value)) return reply({ error: 'Logo must be stored in the site-assets bucket.' }, 400)
      if (key === 'app_download_link' && value && !validHttpsUrl(value)) return reply({ error: 'Enter a valid HTTPS app link.' }, 400)
      const { error } = await db.from('site_settings').upsert({ key, value, updated_at: new Date().toISOString() }, { onConflict: 'key' })
      if (error) return reply({ error: 'Could not save setting.' }, 500)
      if (key === 'logo_url' && body.previousLogoUrl && body.previousLogoUrl !== value) {
        const oldPath = safeLogoPath(body.previousLogoUrl)
        const newPath = safeLogoPath(value)
        if (oldPath && oldPath !== newPath) {
          const { error: storageError } = await db.storage.from('site-assets').remove([oldPath])
          if (storageError) return reply({ error: 'Setting saved, but the previous logo file could not be removed.' }, 500)
        }
      }
      return reply({ ok: true })
    }

    const { data: existing, error: lookupError } = await db.from('site_settings').select('value').eq('key', key).maybeSingle()
    if (lookupError) return reply({ error: 'Could not verify the setting before deletion.' }, 500)
    if (key === 'logo_url' && existing?.value) {
      const path = safeLogoPath(existing.value)
      if (path) {
        const { error: storageError } = await db.storage.from('site-assets').remove([path])
        if (storageError) return reply({ error: 'Logo storage deletion failed; the setting was kept unchanged.' }, 500)
      }
    }
    const { error } = await db.from('site_settings').delete().eq('key', key)
    if (error) return reply({ error: 'Could not permanently delete setting.' }, 500)
    return reply({ ok: true, deleted: true })
  }

  if (body?.action === 'social.save') {
    const id = body.id ? String(body.id) : null
    const platformName = String(body.platformName || '').trim()
    const url = String(body.url || '').trim()
    if ((id && !UUID.test(id)) || !platformName || platformName.length > 60 || !validHttpsUrl(url)) {
      return reply({ error: 'Enter a platform name and valid HTTPS URL.' }, 400)
    }
    const record = { platform_name: platformName, url }
    if (id) record.id = id
    const { data, error } = await db.from('social_media_links').upsert(record).select('id,platform_name,url,sort_order').single()
    if (error) return reply({ error: 'Could not save social link. Platform names must be unique.' }, 500)
    return reply({ ok: true, item: data })
  }

  if (body?.action === 'social.delete') {
    const id = String(body.id || '')
    if (!UUID.test(id)) return reply({ error: 'Invalid social link.' }, 400)
    const { data, error } = await db.from('social_media_links').delete().eq('id', id).select('id').maybeSingle()
    if (error) return reply({ error: 'Could not permanently delete social link.' }, 500)
    if (!data) return reply({ error: 'Social link not found.' }, 404)
    return reply({ ok: true, deleted: true })
  }

  if (body?.action === 'seo.save') {
    const routePath = String(body.routePath || '').trim()
    const metaTitle = String(body.metaTitle || '').trim()
    const metaDescription = String(body.metaDescription || '').trim()
    const keywords = String(body.keywords || '').trim()
    if (!routePath.startsWith('/') || routePath.length > 300 || /[?#]/.test(routePath) || routePath.includes('..') ||
        metaTitle.length > 200 || metaDescription.length > 500 || keywords.length > 1000 ||
        (!metaTitle && !metaDescription && !keywords)) {
      return reply({ error: 'Enter a valid page path and at least one SEO field.' }, 400)
    }
    const { error } = await db.from('page_seo').upsert({
      route_path: routePath, meta_title: metaTitle, meta_description: metaDescription,
      keywords, updated_at: new Date().toISOString(),
    }, { onConflict: 'route_path' })
    if (error) return reply({ error: 'Could not save page SEO.' }, 500)
    return reply({ ok: true })
  }

  if (body?.action === 'seo.delete') {
    const routePath = String(body.routePath || '')
    if (!routePath.startsWith('/') || routePath.length > 300 || /[?#]/.test(routePath)) return reply({ error: 'Invalid page path.' }, 400)
    const { data, error } = await db.from('page_seo').delete().eq('route_path', routePath).select('route_path').maybeSingle()
    if (error) return reply({ error: 'Could not permanently delete SEO entry.' }, 500)
    if (!data) return reply({ error: 'SEO entry not found.' }, 404)
    return reply({ ok: true, deleted: true })
  }

  return reply({ error: 'Unknown action.' }, 400)
}
