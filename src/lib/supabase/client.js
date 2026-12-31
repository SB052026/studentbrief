import { createBrowserClient } from '@supabase/ssr'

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

async function fetchWithTimeout(input, init = {}) {
  const url = typeof input === 'string' ? input : input?.url || input?.href || ''
  const shouldLimit = url.includes('/rest/v1/') || url.includes('/auth/v1/')
  if (!shouldLimit) return fetch(input, init)

  const requestSignal = input && typeof input === 'object' ? input.signal : undefined
  const externalSignal = init.signal || requestSignal
  const controller = new AbortController()
  let timedOut = false
  const onExternalAbort = () => controller.abort(externalSignal.reason)

  if (externalSignal?.aborted) controller.abort(externalSignal.reason)
  else externalSignal?.addEventListener('abort', onExternalAbort, { once: true })

  const timeoutId = setTimeout(() => {
    timedOut = true
    controller.abort(new DOMException('Supabase request timed out', 'TimeoutError'))
  }, REQUEST_TIMEOUT_MS)

  try {
    const response = await fetch(input, { ...init, signal: controller.signal })
    if (!response.ok && url.includes('/rest/v1/')) {
      response.clone().json().then(body => {
        const detail = body?.message || body?.hint || body?.details || `HTTP ${response.status}`
        notifySupabaseError(`Supabase data request failed: ${String(detail).slice(0, 200)}`)
      }).catch(() => {})
    }
    return response
  } catch (error) {
    if (externalSignal?.aborted && !timedOut) throw error

    const status = timedOut ? 504 : 503
    const message = timedOut
      ? 'Supabase response timed out. Please retry.'
      : 'Supabase is temporarily unreachable. Please retry.'
    notifySupabaseError(message)
    return unavailableResponse(status, message)
  } finally {
    clearTimeout(timeoutId)
    externalSignal?.removeEventListener('abort', onExternalAbort)
  }
}

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    { global: { fetch: fetchWithTimeout } }
  )
}
