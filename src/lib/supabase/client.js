import { createBrowserClient } from '@supabase/ssr'

const REQUEST_TIMEOUT_MS = 15000

async function fetchWithTimeout(input, init = {}) {
  const url = typeof input === 'string' ? input : input?.url || ''
  const shouldLimit = url.includes('/rest/v1/') || url.includes('/auth/v1/')
  if (!shouldLimit) return fetch(input, init)

  const controller = new AbortController()
  const externalSignal = init.signal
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
    if (!response.ok && url.includes('/rest/v1/') && typeof window !== 'undefined') {
      response.clone().json().then(body => {
        const detail = body?.message || body?.hint || body?.details || `HTTP ${response.status}`
        window.dispatchEvent(new CustomEvent('studentbrief:supabase-error', {
          detail: { message: String(detail).slice(0, 240) }
        }))
      }).catch(() => {})
    }
    return response
  } catch (error) {
    if (timedOut && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('studentbrief:supabase-error', {
        detail: { message: 'Supabase response 15 seconds mein nahi aaya. Network ya database response check karein, phir Retry karein.' }
      }))
    }
    throw error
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
