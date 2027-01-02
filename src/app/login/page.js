'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import NewtonCradle from '@/components/ui/NewtonCradle'

export default function LoginPage() {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const reason = new URLSearchParams(window.location.search).get('error')
    if (reason === 'session-expired') setError('Session expired, please try signing in again.')
    else if (reason === 'email-link') setError('Email link expired or invalid. Please sign in again.')
    else if (reason === 'oauth') setError('Google sign-in पूरा नहीं हुआ। दोबारा कोशिश करें।')
    else if (reason === 'account') setError('Google account की जानकारी verify नहीं हो सकी।')
    else if (reason === 'profile') setError('Student profile जाँची नहीं जा सकी।')
    else if (reason === 'wrong-role') setError('यह account student account नहीं है। Admin login अलग से करें।')
    else if (reason === 'invalid-id') setError('Invalid ID: यह Admin account है। Student login के लिए दूसरा Google account इस्तेमाल करें।')
    if (reason) window.history.replaceState({}, document.title, window.location.pathname)
  }, [])

  async function continueWithGoogle() {
    if (loading) return
    setLoading(true)
    setError('')
    try {
      const supabase = createClient()
      const { error: authError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: (process.env.NODE_ENV === 'production' ? 'https://www.studentbrief.in' : window.location.origin) + '/auth/student/callback',
          queryParams: { prompt: 'select_account' },
        },
      })
      if (authError) throw authError
    } catch (err) {
      setError('Google sign-in शुरू नहीं हो पाया। कृपया दोबारा कोशिश करें।')
      setLoading(false)
    }
  }

  return (
    <main className="sb-student-entry" style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 20, background: '#F8F9FA', fontFamily: 'var(--font-poppins), Poppins, sans-serif' }}>
      <section style={{ width: '100%', maxWidth: 420, padding: 30, background: '#fff', border: '1px solid #CED4DA', borderRadius: 18, boxShadow: '0 12px 36px rgba(15,23,42,.08)' }}>
        <Link href="/" style={{ color: '#212529', textDecoration: 'none', fontWeight: 800 }}> StudentBrief</Link>
        <h1 style={{ margin: '24px 0 8px', color: '#26075F', fontSize: 27 }}>Student Login</h1>
        <p style={{ color: '#6C757D', lineHeight: 1.6, fontSize: 14 }}>अपने Google account से सुरक्षित रूप से sign in करें। पहली बार आने पर student profile पूरी करनी होगी।</p>
        {error && <p role="alert" style={{ color: '#b91c1c', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, padding: 10, fontSize: 13 }}>{error}</p>}
        <button onClick={continueWithGoogle} disabled={loading} style={{ width: '100%', marginTop: 18, padding: 14, border: 0, borderRadius: 10, background: loading ? '#ADB5BD' : '#212529', color: '#fff', fontSize: 15, fontWeight: 700, cursor: loading ? 'wait' : 'pointer' }}>
          {loading ? 'Google पर भेज रहे हैं…' : 'Continue with Google'}
        </button>
        {loading && <NewtonCradle label="Connecting to Google" />}
        <p style={{ marginTop: 16, color: '#64748b', fontSize: 12, lineHeight: 1.5 }}>हम OTP नहीं भेजते। Google account से authentication होता है।</p>
        <p style={{ margin: '18px 0 0', textAlign: 'center', color: '#64748b', fontSize: 13 }}>नए student हैं? <Link href="/register" style={{ color: '#26075F', fontWeight: 800 }}>Register करें</Link></p>
      </section>
    </main>
  )
}
