'use client'

import NewtonCradle from '@/components/ui/NewtonCradle'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import Link from 'next/link'
import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'

export default function TopicPage({ params }) {
  const [subject, setSubject] = useState(null)
  const [topics, setTopics] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function fetchData() {
      const { subject: subjectId } = await params
      const supabase = createClient()
      const { data: subjectData } = await supabase
        .from('mock_subjects').select('*').eq('id', subjectId).single()
      const { data: topicsData } = await supabase
        .from('mock_topics').select('*').eq('subject_id', subjectId).order('name')
      setSubject(subjectData)
      setTopics(topicsData || [])
      setLoading(false)
    }
    fetchData()
  }, [params])

  return (
    <div className="page-wrapper">
      <Navbar />
      <main style={{ flex: 1, maxWidth: '900px', margin: '0 auto', width: '100%', padding: '1.5rem 1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.75rem', marginBottom: '1rem' }}>
          <Link href="/dashboard/subject-mock" style={{ color: '#1a3c8f', textDecoration: 'none' }}>Subject Mock</Link>
          <span style={{ color: '#ADB5BD' }}></span>
          <span style={{ color: '#6C757D' }}>{subject?.name}</span>
        </div>

        <h1 style={{ fontSize: '1.5rem', fontWeight: 900, color: '#1a3c8f', marginBottom: '0.25rem' }}>{subject?.name}</h1>
        <p style={{ color: '#6C757D', fontSize: '0.9rem', marginBottom: '1.5rem' }}>Topic select karo</p>

        {loading ? (
          <div style={{ textAlign: 'center', padding: '3rem' }}><NewtonCradle /></div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {topics.map(topic => (
              <Link key={topic.id} href={`/dashboard/subject-mock/${subject?.id}/${topic.id}`} style={{ textDecoration: 'none' }}>
                <div style={{ background: 'white', borderRadius: '14px', padding: '1rem 1.25rem', boxShadow: '0 2px 12px rgba(0,0,0,0.06)', display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <span style={{ fontSize: '1.5rem' }}>{topic.name?.trim()?.slice(0, 1)?.toUpperCase() || 'T'}</span>
                  <h3 style={{ fontWeight: 700, color: '#1e293b', fontSize: '0.95rem' }}>{topic.name}</h3>
                  <span style={{ marginLeft: 'auto', color: '#ADB5BD' }}></span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </main>
      <Footer />
    </div>
  )
}
