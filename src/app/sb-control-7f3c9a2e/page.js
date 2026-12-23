'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'

export default function AdminAccessPage() {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function continueWithGoogle() {
    if (loading) return
    setLoading(true)
    setError('')
    const supabase = createClient()
    const { error: authError } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/auth/callback?next=/admin` },
    })
    if (authError) {
      setError('Google sign-in start nahi ho paya. Thodi der baad dobara try karein.')
      setLoading(false)
    }
  }

  return (
    <main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: '24px', background: '#f1f5f9', fontFamily: 'Arial, sans-serif' }}>
      <section style={{ width: '100%', maxWidth: '390px', padding: '32px', background: '#fff', border: '1px solid #e2e8f0', borderRadius: '18px', boxShadow: '0 12px 36px rgba(15,23,42,.08)' }}>
        <h1 style={{ margin: 0, color: '#172f68', fontSize: '25px', fontWeight: 800 }}>StudentBrief Admin</h1>
        <p style={{ color: '#64748b', lineHeight: 1.6, fontSize: '14px' }}>Continue with the authorized Google account to access the administration panel.</p>
        {error && <p role="alert" style={{ color: '#b91c1c', fontSize: '13px' }}>{error}</p>}
        <button onClick={continueWithGoogle} disabled={loading} style={{ width: '100%', padding: '13px 16px', border: 0, borderRadius: '10px', background: loading ? '#94a3b8' : '#172f68', color: '#fff', fontSize: '15px', fontWeight: 700, cursor: loading ? 'wait' : 'pointer' }}>
          {loading ? 'Redirecting…' : 'Continue with Google'}
        </button>
      </section>
    </main>
  )
}
