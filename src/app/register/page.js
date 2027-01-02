'use client'

import { useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'

export default function StudentRegisterPage() {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function registerWithGoogle() {
    if (loading) return
    setLoading(true)
    setError('')
    try {
      const supabase = createClient()
      const { error: authError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: (process.env.NODE_ENV === 'production' ? 'https://www.studentbrief.in' : window.location.origin) + '/auth/student/callback?flow=register',
          queryParams: { prompt: 'select_account' },
        },
      })
      if (authError) throw authError
    } catch {
      setError('Google registration शुरू नहीं हो पाई। दोबारा कोशिश करें।')
      setLoading(false)
    }
  }

  return (
    <main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 20, background: '#F8F5FB', fontFamily: 'Arial, sans-serif' }}>
      <section style={{ width: '100%', maxWidth: 420, padding: 30, background: '#fff', border: '1px solid #E8DFF0', borderRadius: 18, boxShadow: '0 12px 36px rgba(15,23,42,.08)' }}>
        <Link href="/" style={{ color: '#26075F', textDecoration: 'none', fontWeight: 800 }}>StudentBrief</Link>
        <h1 style={{ margin: '24px 0 8px', color: '#26075F', fontSize: 27 }}>Student Registration</h1>
        <p style={{ color: '#64748b', lineHeight: 1.6, fontSize: 14 }}>Google account verify करने के बाद registration form खुलेगा। अपनी student details भरकर profile save करें।</p>
        {error && <p role="alert" style={{ color: '#b91c1c', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, padding: 10, fontSize: 13 }}>{error}</p>}
        <button onClick={registerWithGoogle} disabled={loading} style={{ width: '100%', marginTop: 18, padding: 14, border: 0, borderRadius: 10, background: loading ? '#94a3b8' : '#26075F', color: '#fff', fontSize: 15, fontWeight: 700, cursor: loading ? 'wait' : 'pointer' }}>
          {loading ? 'Google पर भेज रहे हैं…' : 'Register with Google'}
        </button>
        <p style={{ marginTop: 18, textAlign: 'center', color: '#64748b', fontSize: 13 }}>पहले से registered हैं? <Link href="/login" style={{ color: '#26075F', fontWeight: 800 }}>Login करें</Link></p>
      </section>
    </main>
  )
}
