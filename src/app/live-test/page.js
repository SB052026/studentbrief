'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Navbar from '@/components/layout/Navbar'
import NewtonCradle from '@/components/ui/NewtonCradle'
import Footer from '@/components/layout/Footer'
import { LiveTestCountdown } from '@/components/LiveTestScheduleClient'
import { createClient } from '@/lib/supabase/client'

export default function LiveTestPage() {
  const router = useRouter()
  const [status, setStatus] = useState({ loading: true, isOpen: false })
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  async function refreshStatus() {
    const response = await fetch('/api/live-test/register', { cache: 'no-store' })
    const data = await response.json()
    if (!response.ok || !data.ok) throw new Error(data.error || 'Registration status load nahi hua.')
    setStatus({ ...data, loading: false })
    if (data.registered) router.replace('/live-test/instructions')
    else if (data.authenticated && data.profileComplete === false) router.replace('/complete-profile?next=%2Flive-test')
  }

  useEffect(() => {
    let active = true
    fetch('/api/live-test/register', { cache: 'no-store' }).then(async response => {
      const data = await response.json()
      if (!response.ok || !data.ok) throw new Error(data.error || 'Registration status load nahi hua.')
      if (!active) return
      setStatus({ ...data, loading: false })
      if (data.registered) router.replace('/live-test/instructions')
      else if (data.authenticated && data.profileComplete === false) router.replace('/complete-profile?next=%2Flive-test')
    }).catch(error => { if (active) { setStatus({ loading: false, isOpen: false }); setError(error.message || 'Registration status load nahi hua.') } })
    return () => { active = false }
  }, [router])

  async function signIn() {
    if (submitting) return
    setSubmitting(true)
    setError('')
    try {
      const supabase = createClient()
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: (process.env.NODE_ENV === 'production' ? 'https://www.studentbrief.in' : window.location.origin) + '/auth/student/callback?next=%2Flive-test', queryParams: { prompt: 'select_account' } },
      })
      if (error) throw error
    } catch {
      setError('Google sign-in शुरू नहीं हो पाया। दोबारा कोशिश करें।')
      setSubmitting(false)
    }
  }

  async function register() {
    if (submitting) return
    setSubmitting(true)
    setError('')
    try {
      const response = await fetch('/api/live-test/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })
      const result = await response.json().catch(() => ({}))
      if (!response.ok || !result.ok) throw new Error(result.error || 'Registration failed.')
      router.replace('/live-test/instructions')
    } catch (e) {
      setError(e.message || 'Registration failed.')
      setSubmitting(false)
      refreshStatus().catch(() => {})
    }
  }

  return <div className="page-wrapper"><Navbar /><main style={{ flex: 1, maxWidth: 560, width: '100%', margin: '0 auto', padding: '32px 16px' }}>
    <section style={{ background: '#fff', border: '1px solid #dbe3ef', borderRadius: 14, padding: 22 }}>
      <h1 style={{ color: '#172f68', fontSize: '1.5rem', fontWeight: 900, marginBottom: 8 }}>Live Test Registration</h1>
      <p style={{ color: '#64748b', fontSize: 13, marginBottom: 18 }}>Google account से sign in करके Live Test registration सुरक्षित रखें। दूसरे device पर भी इसी account से वापस आ सकते हैं।</p>
      {status.test && <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 10, padding: 12, marginBottom: 14 }}>
        <strong style={{ color: '#172f68' }}>{status.test.title}</strong>
        {status.test.exam_name && <p style={{ fontSize: 12, color: '#64748b', marginTop: 3 }}>{status.test.exam_name}</p>}
        <p style={{ fontSize: 12, color: '#64748b', marginTop: 3 }}>{status.test.total_questions} questions · {status.durationMinutes || '—'} minutes · {(status.test.languages || ['en']).join(' + ')}</p>
      </div>}
      {status.isScheduled && status.startAt && <LiveTestCountdown startAt={status.startAt} serverNow={status.serverNow} />}
      {status.loading ? <NewtonCradle label="Checking Live Test registration" />
        : status.adminBlocked ? <div role="alert" style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b', borderRadius: 10, padding: 14 }}>Admin accounts cannot register for or enter the Live Test.</div>
        : status.blocked ? <div role="alert" style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b', borderRadius: 10, padding: 14 }}>This registration is blocked. Please contact the administrator.</div>
        : !status.isOpen ? <div role="status" style={{ background: '#fff7ed', border: '1px solid #fed7aa', color: '#9a3412', borderRadius: 10, padding: 14 }}><strong>Registration Closed</strong><p style={{ marginTop: 6, fontSize: 13 }}>Registration closes 60 seconds before the scheduled test start.</p></div>
        : !status.authenticated ? <button type="button" onClick={signIn} disabled={submitting} className="btn-primary" style={{ width: '100%', minHeight: 48, opacity: submitting ? .65 : 1 }}>{submitting ? 'Redirecting to Google…' : 'Continue with Google'}</button>
        : <div><p style={{ color: '#334155', fontSize: 13 }}>Signed in as <strong>{status.email || 'Google student account'}</strong>. Your saved profile details will be used for registration.</p><button type="button" onClick={register} disabled={submitting} className="btn-primary" style={{ width: '100%', minHeight: 48, opacity: submitting ? .65 : 1 }}>{submitting ? 'Registering…' : 'Confirm Live Test Registration'}</button></div>}
      {error && <p role="alert" style={{ color: '#b91c1c', fontSize: 13, marginTop: 12 }}>{error}</p>}
      {!status.loading && status.isOpen && status.startAt && <p style={{ color: '#64748b', fontSize: 12, marginTop: 14 }}>Scheduled start: {new Date(status.startAt).toLocaleString()}</p>}
    </section>
  </main><Footer /></div>
}
