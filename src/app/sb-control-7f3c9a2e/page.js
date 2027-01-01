'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

const ADMIN_PANEL_PATH = '/sb-control-7f3c9a2e/panel'

export default function AdminAccessPage() {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const reason = params.get('error')
    const errorCode = params.get('error_code')

    if (reason === 'not-authorized') {
      setError('Access denied: Admin account required.')
    } else if (reason === 'oauth' || reason === 'access_denied' || errorCode === 'user_banned') {
      setError('Admin account Supabase Auth में blocked है। Authentication → Users में केवल Admin account को Unban करें।')
    }

    if (window.location.search) {
      window.history.replaceState({}, document.title, window.location.pathname)
    }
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
          redirectTo: `${process.env.NODE_ENV === 'production' ? 'https://www.studentbrief.in' : window.location.origin}/auth/callback?next=${encodeURIComponent(ADMIN_PANEL_PATH)}`,
          queryParams: { prompt: 'select_account' },
        },
      })
      if (authError) throw authError
    } catch {
      setError('Google sign-in शुरू नहीं हो पाया। Supabase Google provider configuration जाँचें।')
      setLoading(false)
    }
  }

  return (
    <main className="sb-admin-login" style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: '24px', background: '#f1f5f9', fontFamily: 'Arial, sans-serif' }}>
      <section style={{ width: '100%', maxWidth: '390px', padding: '32px', background: '#fff', border: '1px solid #e2e8f0', borderRadius: '18px', boxShadow: '0 12px 36px rgba(15,23,42,.08)' }}>
        <h1 style={{ margin: 0, color: '#172f68', fontSize: '25px', fontWeight: 800 }}>StudentBrief Admin</h1>
        <p style={{ color: '#64748b', lineHeight: 1.6, fontSize: '14px' }}>Continue with the authorized Google account to access the administration panel.</p>
        {error && <p role="alert" style={{ color: '#b91c1c', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '8px', padding: '10px', fontSize: '13px', lineHeight: 1.5 }}>{error}</p>}
        <button onClick={continueWithGoogle} disabled={loading} style={{ width: '100%', padding: '13px 16px', border: 0, borderRadius: '10px', background: loading ? '#94a3b8' : '#172f68', color: '#fff', fontSize: '15px', fontWeight: 700, cursor: loading ? 'wait' : 'pointer' }}>
          {loading ? 'Redirecting…' : 'Continue with Google'}
        </button>
      </section>
    </main>
  )
}
