'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import Link from 'next/link'

export default function AdminDashboard() {
  const [stats, setStats] = useState({})
  const [recentJobs, setRecentJobs] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [retryKey, setRetryKey] = useState(0)

  useEffect(() => {
    let active = true
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), 12000)

    async function fetchStats() {
      const supabase = createClient()
      try {
        const queries = await Promise.all([
          supabase.from('jobs').select('*', { count: 'exact', head: true }).abortSignal(controller.signal),
          supabase.from('results').select('*', { count: 'exact', head: true }).abortSignal(controller.signal),
          supabase.from('answerkeys').select('*', { count: 'exact', head: true }).abortSignal(controller.signal),
          supabase.from('admitcards').select('*', { count: 'exact', head: true }).abortSignal(controller.signal),
          supabase.from('mock_tests').select('*', { count: 'exact', head: true }).abortSignal(controller.signal),
          supabase.from('pyp').select('*', { count: 'exact', head: true }).abortSignal(controller.signal),
          supabase.from('mock_questions').select('*', { count: 'exact', head: true }).abortSignal(controller.signal),
          supabase.from('jobs').select('title, created_at, job_categories(name)').order('created_at', { ascending: false }).limit(5).abortSignal(controller.signal),
        ])
        if (!active) return

        const labels = ['Jobs', 'Results', 'Answer Keys', 'Admit Cards', 'Mock Tests', 'PYP Papers', 'Questions', 'Recent Jobs']
        const failures = queries.flatMap((result, index) => result.error ? [`${labels[index]}: ${result.error.message}`] : [])
        setStats({
          jobs: queries[0].count ?? 0,
          results: queries[1].count ?? 0,
          answerkeys: queries[2].count ?? 0,
          admitcards: queries[3].count ?? 0,
          mockTests: queries[4].count ?? 0,
          pyp: queries[5].count ?? 0,
          questions: queries[6].count ?? 0,
        })
        setRecentJobs(queries[7].data || [])
        setLoadError(failures.length ? failures.join(' | ') : '')
      } catch (error) {
        if (active) {
          setLoadError(controller.signal.aborted
            ? 'Database request timed out. Network ya Supabase response check karein, phir Retry karein.'
            : error?.message || 'Dashboard data load nahi ho paya.')
        }
      } finally {
        clearTimeout(timeoutId)
        if (active) setLoading(false)
      }
    }

    setLoading(true)
    setLoadError('')
    fetchStats()

    return () => {
      active = false
      clearTimeout(timeoutId)
      controller.abort()
    }
  }, [retryKey])

  const cards = [
    { label: 'Jobs', value: stats.jobs, icon: '💼', color: '#dbeafe', text: '#1e40af', href: '/admin/jobs' },
    { label: 'Results', value: stats.results, icon: '📋', color: '#dcfce7', text: '#166534', href: '/admin/results' },
    { label: 'Answer Keys', value: stats.answerkeys, icon: '📝', color: '#fce7f3', text: '#9d174d', href: '/admin/answerkeys' },
    { label: 'Admit Cards', value: stats.admitcards, icon: '🎫', color: '#fef3c7', text: '#92400e', href: '/admin/admitcards' },
    { label: 'Mock Tests', value: stats.mockTests, icon: '🧪', color: '#ede9fe', text: '#5b21b6', href: '/admin/mock-test' },
    { label: 'PYP Papers', value: stats.pyp, icon: '📄', color: '#cffafe', text: '#0e7490', href: '/admin/pyp' },
    { label: 'Questions', value: stats.questions, icon: '❓', color: '#fce7f3', text: '#be185d', href: '/admin/mock-test' },
  ]

  return (
    <div>
      <h1 style={{ fontSize: '1.3rem', fontWeight: 900, color: '#1a3c8f', marginBottom: '1.5rem' }}>📊 Admin Dashboard</h1>

      {loadError && (
        <div role="alert" style={{ background: '#fff7ed', border: '1px solid #fed7aa', color: '#9a3412', borderRadius: '10px', padding: '12px', marginBottom: '1rem', fontSize: '0.82rem' }}>
          <p style={{ fontWeight: 700, marginBottom: '6px' }}>Dashboard data mein dikkat</p>
          <p>{loadError}</p>
          <button onClick={() => setRetryKey(value => value + 1)} style={{ marginTop: '10px', background: '#9a3412', color: 'white', border: 0, borderRadius: '7px', padding: '7px 12px', fontWeight: 700 }}>Retry</button>
        </div>
      )}

      {loading && <p role="status" style={{ color: '#64748b', marginBottom: '1rem', fontSize: '0.82rem' }}>Dashboard data load ho raha hai…</p>}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.75rem', marginBottom: '1.5rem' }}>
        {cards.map(card => (
          <Link key={card.label} href={card.href} style={{ textDecoration: 'none' }}>
            <div style={{ background: 'white', borderRadius: '12px', padding: '1rem', boxShadow: '0 2px 8px rgba(0,0,0,0.06)', display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div style={{ width: '42px', height: '42px', borderRadius: '10px', background: card.color, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.2rem', flexShrink: 0 }}>{card.icon}</div>
              <div style={{ flex: 1 }}>
                <p style={{ fontSize: '0.7rem', color: '#94a3b8' }}>{card.label}</p>
                <p style={{ fontSize: '1.4rem', fontWeight: 900, color: card.text, lineHeight: 1 }}>{card.value ?? (loading ? '…' : 0)}</p>
              </div>
            </div>
          </Link>
        ))}
      </div>

      <div style={{ background: 'white', borderRadius: '12px', padding: '1.25rem', boxShadow: '0 2px 8px rgba(0,0,0,0.06)', marginBottom: '1.5rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <h2 style={{ fontWeight: 800, color: '#1a3c8f', fontSize: '0.9rem' }}>💼 Recent Jobs</h2>
          <Link href="/admin/jobs" style={{ fontSize: '0.72rem', color: '#1a3c8f', textDecoration: 'none', fontWeight: 600 }}>Sab dekho →</Link>
        </div>
        {recentJobs.length ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {recentJobs.map((job, i) => (
              <div key={job.id || i} style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '8px', background: '#f8fafc', borderRadius: '8px' }}>
                <span>💼</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{ fontSize: '0.78rem', fontWeight: 600, color: '#1e293b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{job.title}</p>
                  <p style={{ fontSize: '0.65rem', color: '#94a3b8' }}>{job.job_categories?.name}</p>
                </div>
                <span style={{ fontSize: '0.65rem', color: '#94a3b8', flexShrink: 0 }}>{job.created_at ? new Date(job.created_at).toLocaleDateString('en-IN') : ''}</span>
              </div>
            ))}
          </div>
        ) : <p style={{ color: '#94a3b8', fontSize: '0.8rem' }}>{loading ? 'Loading jobs…' : 'Abhi koi job available nahi hai.'}</p>}
      </div>

      <div style={{ background: 'white', borderRadius: '12px', padding: '1.25rem', boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}>
        <h2 style={{ fontWeight: 800, color: '#1a3c8f', fontSize: '0.9rem', marginBottom: '1rem' }}>⚡ Quick Actions</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.75rem' }}>
          {[
            { href: '/admin/jobs', label: '+ New Job', bg: '#1a3c8f' },
            { href: '/admin/results', label: '+ New Result', bg: '#16a34a' },
            { href: '/sb-control-7f3c9a2e/panel/exams', label: '🎓 Exam Catalog', bg: '#475569' },
            { href: '/admin/mock-test', label: '+ Mock Test', bg: '#7c3aed' },
            { href: '/admin/settings', label: '⚙️ Settings', bg: '#f97316' },
          ].map(btn => (
            <Link key={btn.href} href={btn.href} style={{ display: 'block', textAlign: 'center', background: btn.bg, color: 'white', padding: '10px', borderRadius: '10px', fontWeight: 700, fontSize: '0.82rem', textDecoration: 'none' }}>{btn.label}</Link>
          ))}
        </div>
      </div>
    </div>
  )
}
