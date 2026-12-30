'use client'

import { useEffect, useState } from 'react'
import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import { createClient } from '@/lib/supabase/client'

export default function AboutPage() {
  const [content, setContent] = useState('')
  useEffect(() => {
    createClient().from('site_settings').select('value').eq('key', 'about_us_content').maybeSingle()
      .then(({ data }) => setContent(data?.value || ''))
  }, [])

  return <div className="page-wrapper">
    <Navbar />
    <main style={{ flex: 1, maxWidth: 700, margin: '0 auto', width: '100%', padding: '2rem 1rem' }}>
      <h1 style={{ fontSize: '1.75rem', fontWeight: 900, color: '#1a3c8f', marginBottom: '1rem' }}>About Us</h1>
      <div style={{ background: 'white', borderRadius: 16, padding: '1.5rem', boxShadow: '0 4px 20px rgba(0,0,0,0.06)' }}>
        <p style={{ color: '#475569', fontSize: '0.9rem', lineHeight: 1.8, whiteSpace: 'pre-line' }}>
          {content || 'StudentBrief ka mission hai har student ko exam ki taiyari ke liye best resources ek jagah dena. Latest government jobs, results, mock tests, previous year papers aur live tests, sab kuch ek platform par.'}
        </p>
      </div>
    </main>
    <Footer />
  </div>
}
