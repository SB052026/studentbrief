import { createClient } from '@/lib/supabase/client'

export async function submitPublicEvent(type, payload, timeoutMs = 3000) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!supabaseUrl || !anonKey) return { ok: false, error: 'Service is not configured.' }

  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs)

  try {
    const supabase = createClient()
    const { data: { session } } = await supabase.auth.getSession()
    const response = await fetch(`${supabaseUrl}/functions/v1/contact-submit`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: anonKey,
        Authorization: `Bearer ${session?.access_token || anonKey}`,
      },
      body: JSON.stringify({ ...payload, type }),
      signal: controller.signal,
    })
    const data = await response.json().catch(() => ({}))
    return { ok: response.ok, error: data.error || null }
  } catch (error) {
    return {
      ok: false,
      error: error.name === 'AbortError' ? 'Request timed out.' : 'Network request failed.',
    }
  } finally {
    clearTimeout(timeoutId)
  }
}
