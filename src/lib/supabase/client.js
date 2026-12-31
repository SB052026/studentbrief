import { createBrowserClient } from '@supabase/ssr'
import { createBoundedFetch } from '@/lib/supabase/boundedFetch'

const REQUEST_TIMEOUT_MS = 15000

function notifySupabaseError(message) {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent('studentbrief:supabase-error', {
    detail: { message }
  }))
}

function unavailableResponse(status, message) {
  return new Response(JSON.stringify({ message }), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  })
}

const boundedFetch = createBoundedFetch(REQUEST_TIMEOUT_MS, notifySupabaseError)

async function fetchWithTimeout(input, init = {}) {
  const url = typeof input === 'string' ? input : input?.url || input?.href || ''
  const response = await boundedFetch(input, init)
  if (!response.ok && url.includes('/rest/v1/')) {
    response.clone().json().then(body => {
      const detail = body?.message || body?.hint || body?.details || `HTTP ${response.status}`
      notifySupabaseError(`Supabase data request failed: ${String(detail).slice(0, 200)}`)
    }).catch(() => {})
  }
  return response
}

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    { global: { fetch: fetchWithTimeout } }
  )
}
