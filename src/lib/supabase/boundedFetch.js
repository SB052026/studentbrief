const DEFAULT_TIMEOUT_MS = 10000

export function createBoundedFetch(timeoutMs = DEFAULT_TIMEOUT_MS, onUnavailable) {
  return async function boundedFetch(input, init = {}) {
    const requestSignal = input && typeof input === 'object' ? input.signal : undefined
    const signals = [...new Set([init.signal, requestSignal].filter(Boolean))]
    const controller = new AbortController()
    let timedOut = false
    const abortFromCaller = (signal) => controller.abort(signal.reason)
    const listeners = signals.map(signal => {
      const listener = () => abortFromCaller(signal)
      if (signal.aborted) listener()
      else signal.addEventListener('abort', listener, { once: true })
      return { signal, listener }
    })

    const timeoutId = setTimeout(() => {
      timedOut = true
      controller.abort(new DOMException('Supabase request timed out', 'TimeoutError'))
    }, timeoutMs)

    try {
      return await fetch(input, { ...init, signal: controller.signal })
    } catch (error) {
      if (!timedOut && signals.some(signal => signal.aborted)) throw error
      const message = timedOut
        ? 'Supabase request timed out. Please retry.'
        : 'Supabase is temporarily unreachable. Please retry.'
      onUnavailable?.(message)
      return new Response(
        JSON.stringify({ message }),
        {
          status: timedOut ? 504 : 503,
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Retry-After': '10',
          },
        }
      )
    } finally {
      clearTimeout(timeoutId)
      listeners.forEach(({ signal, listener }) => signal.removeEventListener('abort', listener))
    }
  }
}
