'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'

function formatCountdown(milliseconds) {
  const totalSeconds = Math.max(0, Math.ceil(milliseconds / 1000))
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  return [hours, minutes, seconds].map(value => String(value).padStart(2, '0')).join(':')
}

export function LiveTestCountdown({ startAt, serverNow, compact = false }) {
  const [remaining, setRemaining] = useState(null)

  useEffect(() => {
    const target = new Date(startAt).getTime()
    if (!startAt || !Number.isFinite(target)) {
      setRemaining(null)
      return
    }

    const serverTimestamp = Number(serverNow)
    const clockOffset = Number.isFinite(serverTimestamp) ? serverTimestamp - Date.now() : 0
    const tick = () => setRemaining(Math.max(0, target - (Date.now() + clockOffset)))
    tick()
    const timer = setInterval(tick, 1000)
    return () => clearInterval(timer)
  }, [startAt, serverNow])

  if (!startAt) return null

  return (
    <div role="timer" aria-label="Live Test countdown" aria-live="off" style={{ marginTop: compact ? 6 : 14 }}>
      <p style={{ color: compact ? 'rgba(255,255,255,0.78)' : '#64748b', fontSize: compact ? 10 : 13, marginBottom: 3 }}>
        Live Test starts in
      </p>
      <p style={{ color: compact ? '#fff' : '#172f68', fontSize: compact ? '0.82rem' : '2rem', fontWeight: 900, fontVariantNumeric: 'tabular-nums', letterSpacing: compact ? 0 : 1, lineHeight: 1.2 }}>
        {remaining === null ? '--:--:--' : remaining > 0 ? formatCountdown(remaining) : 'Test has started'}
      </p>
    </div>
  )
}

function useLiveTestCountdown(schedule, onStart) {
  const [ticketReady, setTicketReady] = useState(false)
  const [entryError, setEntryError] = useState('')
  const [clockOffset, setClockOffset] = useState(0)
  const [remaining, setRemaining] = useState(Math.max(0, new Date(schedule.start_at).getTime() - Date.now()))
  const startedRef = useRef(false)

  useEffect(() => {
    let active = true
    fetch('/api/live-test/entry', { method: 'POST', cache: 'no-store' })
      .then(async response => {
        const result = await response.json().catch(() => ({}))
        if (!response.ok || !result.ok) throw new Error(result.error || 'Waiting-room entry could not be secured.')
        if (active) { setClockOffset(result.serverNow - Date.now()); setTicketReady(true) }
      })
      .catch(error => {
        if (active) setEntryError(error.message || 'Entry could not be secured. Reload before the test starts.')
      })
    return () => { active = false }
  }, [schedule.start_at])

  useEffect(() => {
    const tick = () => {
      const next = Math.max(0, new Date(schedule.start_at).getTime() - (Date.now() + clockOffset))
      setRemaining(next)
      if (next === 0 && ticketReady && !startedRef.current) {
        startedRef.current = true
        onStart()
      }
    }
    tick()
    const interval = setInterval(tick, 250)
    return () => clearInterval(interval)
  }, [schedule.start_at, ticketReady, clockOffset, onStart])

  return { ticketReady, entryError, remaining }
}

export function LiveTestInstructionsClient({ schedule, test }) {
  const router = useRouter()
  const languages = Array.isArray(test?.languages) && test.languages.length ? test.languages : ['en']
  const [language, setLanguage] = useState(languages[0])
  const onStart = useCallback(() => {
    router.replace('/live-test/attempt?language=' + language)
  }, [router, language])
  const { ticketReady, entryError, remaining } = useLiveTestCountdown(schedule, onStart)
  const lines = String(test?.instructions || '').replace(/\\\\n/g, '\\n').split('\\n').filter(line => line.trim())

  return (
    <section style={{ background: '#fff', border: '1px solid #dbe3ef', borderRadius: 14, padding: 20, display: 'grid', gap: 14 }}>
      <div>
        <p style={{ color: '#c2410c', fontSize: 11, fontWeight: 900, textTransform: 'uppercase' }}>Live Test</p>
        <h1 style={{ color: '#172f68', fontSize: '1.35rem', fontWeight: 900, marginTop: 4 }}>{test?.title}</h1>
        {test?.exam_name && <p style={{ color: '#64748b', fontSize: 13, marginTop: 3 }}>{test.exam_name}</p>}
        <p style={{ color: '#64748b', fontSize: 12, marginTop: 5 }}>{test?.total_questions || '—'} questions · {schedule.duration_minutes} minutes</p>
      </div>
      <div style={{ background: '#f8fafc', borderRadius: 10, padding: 14 }}>
        <p style={{ color: '#64748b', fontSize: 12, marginBottom: 4 }}>Live Test starts in</p>
        <p style={{ color: '#172f68', fontSize: '2rem', fontWeight: 900, fontVariantNumeric: 'tabular-nums', letterSpacing: 1 }}>{formatCountdown(remaining)}</p>
        <p style={{ color: '#64748b', fontSize: 12 }}>Scheduled start: {new Date(schedule.start_at).toLocaleString()}</p>
      </div>
      <div>
        <h2 style={{ color: '#172f68', fontSize: 14, fontWeight: 900, marginBottom: 8 }}>Instructions {test?.instructions_locked !== false ? '(Locked)' : ''}</h2>
        <ol style={{ paddingLeft: 20, display: 'grid', gap: 7, color: '#334155', fontSize: 13, lineHeight: 1.55 }}>
          {lines.map((line, index) => <li key={index}>{line}</li>)}
        </ol>
      </div>
      {languages.length > 1 && <>
        <label htmlFor="live-test-language" style={{ color: '#1e293b', fontWeight: 700 }}>Question Language</label>
        <select id="live-test-language" value={language} onChange={event => setLanguage(event.target.value)} style={{ width: '100%', minHeight: 44, padding: '10px 12px', border: '1px solid #cbd5e1', borderRadius: 8, background: '#fff', color: '#1e293b' }}>
          {languages.map(value => <option key={value} value={value}>{value === 'hi' ? 'हिन्दी' : 'English'}</option>)}
        </select>
      </>}
      {entryError && <p role="alert" style={{ color: '#b91c1c', fontSize: 13 }}>{entryError}</p>}
      <button type="button" disabled={!ticketReady || remaining > 0} onClick={() => router.push('/live-test/attempt?language=' + language)} className="btn-primary" style={{ minHeight: 48, padding: '10px 18px', opacity: ticketReady && remaining <= 0 ? 1 : 0.55, cursor: ticketReady && remaining <= 0 ? 'pointer' : 'not-allowed' }}>Start Test</button>
      <p style={{ color: '#64748b', fontSize: 12 }}>The test opens at the scheduled start and closes automatically when the server timer expires.</p>
    </section>
  )
}

export function LiveTestWaitingClient({ schedule, language = 'en' }) {
  const router = useRouter()
  const onStart = useCallback(() => router.refresh(), [router])
  const { ticketReady, entryError, remaining } = useLiveTestCountdown(schedule, onStart)

  return (
    <section style={{ background: '#fff', border: '1px solid #dbe3ef', borderRadius: 14, padding: 22, textAlign: 'center' }}>
      <h1 style={{ color: '#172f68', fontSize: '1.3rem', fontWeight: 900, marginBottom: 8 }}>Live Test Waiting Room</h1>
      <p style={{ color: '#64748b', marginBottom: 8 }}>The test will start automatically in</p>
      <p style={{ color: '#172f68', fontSize: '2.2rem', fontWeight: 900, fontVariantNumeric: 'tabular-nums', letterSpacing: 1 }}>{formatCountdown(remaining)}</p>
      <p style={{ color: '#64748b', fontSize: 12, marginTop: 8 }}>Language: {language === 'hi' ? 'Hindi' : 'English'}</p>
      {!ticketReady && !entryError && <p style={{ color: '#64748b', fontSize: 12, marginTop: 10 }}>Securing your entry...</p>}
      {entryError && <p role="alert" style={{ color: '#b91c1c', fontSize: 13, marginTop: 10 }}>{entryError}</p>}
    </section>
  )
}

export function BlockedLiveTestNotice() {
  useEffect(() => {
    window.alert("You can't enter running test, try later.")
  }, [])

  return (
    <section role="alert" style={{ background: '#fff', border: '1px solid #fecaca', borderRadius: 14, padding: 22, textAlign: 'center' }}>
      <h1 style={{ color: '#991b1b', fontSize: '1.2rem', fontWeight: 900 }}>Entry Closed</h1>
      <p style={{ color: '#7f1d1d', marginTop: 8 }}>You can't enter running test, try later.</p>
    </section>
  )
}
