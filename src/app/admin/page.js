'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import Link from 'next/link'

export default function AdminDashboard() {
  const [stats, setStats] = useState({})
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [retryKey, setRetryKey] = useState(0)
  const [expiredItems, setExpiredItems] = useState([])
  const [expiredLoading, setExpiredLoading] = useState(true)
  const [expiredError, setExpiredError] = useState('')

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
          supabase.from('guest_mock_questions').select('*', { count: 'exact', head: true }).abortSignal(controller.signal),
          supabase.from('contact_submissions').select('*', { count: 'exact', head: true }).abortSignal(controller.signal),
        ])
        if (!active) return

        const labels = ['Jobs', 'Results', 'Answer Keys', 'Admit Cards', 'Mock Tests', 'PYP Papers', 'Questions', 'Students']
        const failures = queries.flatMap((result, index) => result.error ? [`${labels[index]}: ${result.error.message}`] : [])
        setStats({
          jobs: queries[0].count ?? 0,
          results: queries[1].count ?? 0,
          answerkeys: queries[2].count ?? 0,
          admitcards: queries[3].count ?? 0,
          mockTests: queries[4].count ?? 0,
          pyp: queries[5].count ?? 0,
          questions: queries[6].count ?? 0,
          students: queries[7].count ?? 0,
        })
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

  useEffect(() => {
    let active = true
    const supabase = createClient()
    const localToday = () => {
      const now = new Date()
      return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
    }
    const refreshExpired = async () => {
      const today = localToday()
      const requests = await Promise.all([
        supabase.from('jobs').select('id, title, last_date').lt('last_date', today),
        supabase.from('results').select('id, title, result_date').lt('result_date', today),
        supabase.from('admitcards').select('id, title, download_last_date').lt('download_last_date', today),
        supabase.from('answerkeys').select('id, title, objection_last_date').lt('objection_last_date', today),
      ])
      if (!active) return
      const labels = ['Jobs', 'Results', 'Admit Cards', 'Answer Keys']
      const dateFields = ['last_date', 'result_date', 'download_last_date', 'objection_last_date']
      const errors = requests.filter((item) => item.error)
      if (errors.length) {
        setExpiredError('Expired updates load nahi ho paaye. Admin access ya database connection check karein.')
        setExpiredLoading(false)
        return
      }
      const combined = requests.flatMap((result, index) => (result.data || []).map((item) => ({
        id: item.id,
        service: labels[index],
        title: item.title || 'Untitled update',
        expiredDate: item[dateFields[index]],
      }))).sort((a, b) => String(a.expiredDate).localeCompare(String(b.expiredDate)))
      setExpiredItems(combined)
      setExpiredError('')
      setExpiredLoading(false)
    }
    refreshExpired()
    const intervalId = setInterval(refreshExpired, 60000)
    const channel = supabase.channel('admin-expired-updates-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'jobs' }, refreshExpired)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'results' }, refreshExpired)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'admitcards' }, refreshExpired)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'answerkeys' }, refreshExpired)
      .subscribe()
    return () => {
      active = false
      clearInterval(intervalId)
      supabase.removeChannel(channel)
    }
  }, [])

  const cards = [
    { label: 'Jobs', value: stats.jobs, icon: '', color: '#dbeafe', text: '#1e40af', href: '/admin/jobs' },
    { label: 'Results', value: stats.results, icon: '', color: '#dcfce7', text: '#166534', href: '/admin/results' },
    { label: 'Answer Keys', value: stats.answerkeys, icon: '', color: '#fce7f3', text: '#9d174d', href: '/admin/answerkeys' },
    { label: 'Admit Cards', value: stats.admitcards, icon: '', color: '#fef3c7', text: '#92400e', href: '/admin/admitcards' },
    { label: 'Mock Tests', value: stats.mockTests, icon: '', color: '#ede9fe', text: '#5b21b6', href: '/admin/mock-test' },
    { label: 'PYP Papers', value: stats.pyp, icon: '', color: '#cffafe', text: '#0e7490', href: '/admin/pyp' },
    { label: 'Questions', value: stats.questions, icon: '', color: '#fce7f3', text: '#be185d', href: '/admin/mock-test' },
    { label: 'Student', value: stats.students, icon: '', color: '#e0f2fe', text: '#075985' },
  ]

  return (
    <div>
      <h1 style={{ fontSize: '1.3rem', fontWeight: 900, color: '#1a3c8f', marginBottom: '1.5rem' }}> Admin Dashboard</h1>

      {loadError && (
        <div role="alert" style={{ background: '#fff7ed', border: '1px solid #fed7aa', color: '#9a3412', borderRadius: '10px', padding: '12px', marginBottom: '1rem', fontSize: '0.82rem' }}>
          <p style={{ fontWeight: 700, marginBottom: '6px' }}>Dashboard data mein dikkat</p>
          <p>{loadError}</p>
          <button onClick={() => setRetryKey(value => value + 1)} style={{ marginTop: '10px', background: '#9a3412', color: 'white', border: 0, borderRadius: '7px', padding: '7px 12px', fontWeight: 700 }}>Retry</button>
        </div>
      )}

      {loading && <p role="status" style={{ color: '#64748b', marginBottom: '1rem', fontSize: '0.82rem' }}>Dashboard data load ho raha hai…</p>}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.75rem', marginBottom: '1.5rem' }}>
        {cards.map(card => {
          const content = (
            <div style={{ background: 'white', borderRadius: '12px', padding: '1rem', boxShadow: '0 2px 8px rgba(0,0,0,0.06)', display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div style={{ width: '42px', height: '42px', borderRadius: '10px', background: card.color, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.2rem', flexShrink: 0 }}>{card.label?.trim()?.slice(0, 1)?.toUpperCase() || 'S'}</div>
              <div style={{ flex: 1 }}>
                <p style={{ fontSize: '0.7rem', color: '#94a3b8' }}>{card.label}</p>
                <p style={{ fontSize: '1.4rem', fontWeight: 900, color: card.text, lineHeight: 1 }}>{card.value ?? (loading ? '…' : 0)}</p>
              </div>
            </div>
          )
          return card.href
            ? <Link key={card.label} href={card.href} style={{ textDecoration: 'none' }}>{content}</Link>
            : <div key={card.label}>{content}</div>
        })}
      </div>

      <div style={{ background: 'white', borderRadius: '12px', padding: '1.25rem', boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}>
        <h2 style={{ fontWeight: 800, color: '#1a3c8f', fontSize: '0.9rem', marginBottom: '1rem' }}> Quick Actions</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.75rem' }}>
          {[
            { href: '/admin/jobs', label: 'New Jobs', bg: '#1a3c8f' },
            { href: '/admin/results', label: 'New Result', bg: '#16a34a' },
            { href: '/admin/admitcards', label: 'New Admit Card', bg: '#0e7490' },
            { href: '/admin/answerkeys', label: 'New Answer Key', bg: '#7c3aed' },
            { href: '/admin/settings', label: 'Settings', bg: '#f97316', fullWidth: true },
          ].map(btn => (
            <Link key={btn.href} href={btn.href} style={{ display: 'block', gridColumn: btn.fullWidth ? '1 / -1' : 'auto', textAlign: 'center', background: btn.bg, color: 'white', padding: '10px', borderRadius: '10px', fontWeight: 700, fontSize: '0.82rem', textDecoration: 'none' }}>{btn.label}</Link>
          ))}
        </div>
      </div>

      <section aria-labelledby="expired-updates-title" style={{ marginTop: '1.25rem', background: 'white', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '1.25rem', boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}>
        <h2 id="expired-updates-title" style={{ fontWeight: 800, color: '#1a3c8f', fontSize: '0.95rem', margin: '0 0 0.5rem' }}>Expired Updates</h2>
        <p style={{ margin: '0 0 1rem', color: '#64748b', fontSize: '0.8rem' }}>Expired items ko review karke zarurat ke mutabik manually remove karein. Koi item automatically delete nahi hota.</p>
        {expiredLoading ? (
          <p role="status" style={{ margin: 0, color: '#64748b', fontSize: '0.82rem' }}>Expiry status check ho raha hai…</p>
        ) : expiredError ? (
          <p role="alert" style={{ margin: 0, color: '#9a3412', fontSize: '0.82rem' }}>{expiredError}</p>
        ) : expiredItems.length ? (
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: '0.6rem' }}>
            {expiredItems.map((item) => (
              <li key={`${item.service}-${item.id}`} style={{ display: 'grid', gridTemplateColumns: 'minmax(90px, 0.7fr) minmax(0, 2fr) minmax(100px, 0.8fr)', gap: '0.6rem', alignItems: 'center', padding: '0.75rem', borderRadius: '8px', background: '#fff7ed', color: '#7c2d12', fontSize: '0.82rem' }}>
                <strong>{item.service}</strong>
                <span style={{ overflowWrap: 'anywhere' }}>{item.title}</span>
                <time dateTime={item.expiredDate} style={{ fontWeight: 700 }}>{new Date(`${item.expiredDate}T00:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</time>
              </li>
            ))}
          </ul>
        ) : (
          <p role="status" style={{ margin: 0, color: '#166534', fontSize: '0.84rem', fontWeight: 700 }}>No expired updates</p>
        )}
      </section>
    </div>
  )
}
