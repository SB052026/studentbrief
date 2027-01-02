'use client'

import NewtonCradle from '@/components/ui/NewtonCradle'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'

export default function MockTestPage() {
  const [tests, setTests] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    async function load() {
      const { data, error: queryError } = await createClient().from('mock_tests')
        .select('id,title,exam_name,mode,duration_minutes,total_questions,languages,created_at')
        .eq('is_published', true).order('created_at', { ascending: false })
      if (!active) return
      if (queryError) setError('Mock Tests load nahi ho paaye.')
      setTests(data || [])
      setLoading(false)
    }
    load()
    return () => { active = false }
  }, [])
  return <div className="page-wrapper"><Navbar/><main className="sb-assessment-list" style={{ flex: 1, maxWidth: 900, margin: '0 auto', width: '100%', padding: '1.5rem 1rem' }}>
    <h1 style={{ fontSize: '1.5rem', fontWeight: 900, color: '#212529', marginBottom: 5 }}>Mock Tests</h1>
    <p style={{ color: '#6C757D', fontSize: 13, marginBottom: 18 }}>Choose a test and start your practice.</p>
    {loading ? <div style={{ textAlign: 'center', padding: '3rem' }}><NewtonCradle /></div> : error ? <p role="alert" style={{ color: '#991b1b' }}>{error}</p> : tests.length ? <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(240px,1fr))', gap: 12 }}>
      {tests.map(test => <article key={test.id} style={{ background: '#fff', border: '1px solid #DEE2E6', borderRadius: 12, padding: 16 }}>
        <p style={{ color: '#c2410c', fontSize: 11, fontWeight: 900, textTransform: 'uppercase' }}>{test.mode === 'subject' ? 'Subject Test' : test.mode === 'topic' ? 'Topic-Wise Test' : 'Full Test'}</p>
        <h2 style={{ color: '#212529', fontSize: 16, fontWeight: 900, marginTop: 5 }}>{test.title}</h2>
        <p style={{ color: '#6C757D', fontSize: 12, marginTop: 4 }}>{test.exam_name || 'All exams'} · {test.total_questions} questions · {test.duration_minutes} minutes · {(test.languages || ['en']).map(x => x === 'hi' ? 'Hindi' : 'English').join(' + ')}</p>
        <Link href={`/dashboard/mock-test/instructions?id=${test.id}&title=${encodeURIComponent(test.title)}`} style={{ display: 'inline-block', marginTop: 13, padding: '9px 14px', background: '#212529', color: '#fff', borderRadius: 8, fontSize: 13, fontWeight: 800, textDecoration: 'none' }}>Start Test</Link>
      </article>)}
    </div> : <p style={{ color: '#6C757D', padding: 18, background: '#fff', borderRadius: 10 }}>No Mock Tests are available right now.</p>}
  </main><Footer/></div>
}
