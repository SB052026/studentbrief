'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import { createClient } from '@/lib/supabase/client'
import { useUser } from '@/components/UserProvider'

const panel = { background: '#fff', border: '1px solid #E8DFF0', borderRadius: 16, padding: 18, minWidth: 0, boxShadow: '0 2px 8px rgba(15,23,42,.035)' }
const muted = { color: '#64748b', fontSize: 13 }
const linkStyle = { color: '#590981', fontWeight: 700, textDecoration: 'none', fontSize: 13 }

function durationLabel(seconds = 0) {
  const minutes = Math.max(0, Math.round(Number(seconds || 0) / 60))
  if (minutes < 60) return minutes + ' min'
  return Math.floor(minutes / 60) + 'h ' + (minutes % 60) + 'm'
}
function dateLabel(value) {
  if (!value) return 'Not available'
  return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(value))
}
function classify(rows, idKey, nameKey) {
  const grouped = new Map()
  rows.forEach(row => {
    const name = row[nameKey]
    const id = row[idKey] || name
    if (!name || !id) return
    const current = grouped.get(id) || { id, name, correct: 0, total: 0, attempts: 0 }
    current.correct += Number(row.correct_count || 0)
    current.total += Number(row.total_questions || 0)
    current.attempts += 1
    grouped.set(id, current)
  })
  return [...grouped.values()].filter(item => item.total > 0 && item.attempts >= 1)
    .map(item => ({ ...item, accuracy: Math.round((item.correct / item.total) * 100) }))
    .sort((a, b) => a.accuracy - b.accuracy)
}

function PerformanceCard({ title, description, rows, kind }) {
  const filtered = kind === 'weak' ? rows.filter(x => x.accuracy < 60)
    : kind === 'moderate' ? rows.filter(x => x.accuracy >= 60 && x.accuracy < 80)
      : rows.filter(x => x.accuracy >= 80)
  const accent = kind === 'weak' ? '#b91c1c' : kind === 'moderate' ? '#a16207' : '#15803d'
  return (
    <section style={panel}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 5 }}>
        <h3 style={{ margin: 0, color: '#26075F', fontSize: 16 }}>{title}</h3>
        <span style={{ color: accent, background: kind === 'weak' ? '#fef2f2' : kind === 'moderate' ? '#fffbeb' : '#f0fdf4', borderRadius: 999, padding: '4px 9px', fontSize: 11, fontWeight: 800 }}>{filtered.length} topics</span>
      </div>
      <p style={{ ...muted, margin: '0 0 14px' }}>{description}</p>
      {filtered.length ? <div style={{ display: 'grid', gap: 11 }}>
        {filtered.slice(0, 5).map(item => (
          <div key={item.id}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, fontSize: 13, marginBottom: 5 }}>
              <strong style={{ color: '#334155' }}>{item.name}</strong>
              <span style={{ color: accent, fontWeight: 800 }}>{item.accuracy}%</span>
            </div>
            <div style={{ height: 7, background: '#E8DFF0', borderRadius: 10, overflow: 'hidden' }}>
              <div style={{ width: item.accuracy + '%', height: '100%', background: accent, borderRadius: 10 }} />
            </div>
            <p style={{ ...muted, fontSize: 11, margin: '4px 0 0' }}>{item.attempts} test attempts · {item.correct}/{item.total} correct</p>
          </div>
        ))}
      </div> : <p style={{ ...muted, margin: 0 }}>Enough test data is not available yet. Complete a few mapped tests to see this analysis.</p>}
    </section>
  )
}

function UpdateCard({ title, icon, href, items, tone }) {
  return (
    <section style={panel}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 12 }}>
        <h3 style={{ margin: 0, color: '#26075F', fontSize: 16 }}>{title}</h3>
        <Link href={href} style={linkStyle}>View all </Link>
      </div>
      {items.length ? <div style={{ display: 'grid', gap: 10 }}>
        {items.slice(0, 4).map(item => (
          <Link key={item.id} href={item.href} style={{ display: 'block', textDecoration: 'none', borderLeft: '3px solid ' + tone, padding: '2px 0 2px 10px' }}>
            <p style={{ color: '#334155', fontSize: 13, fontWeight: 700, lineHeight: 1.4, margin: 0 }}>{item.title}</p>
            <p style={{ ...muted, fontSize: 11, margin: '3px 0 0' }}>{dateLabel(item.created_at)}</p>
          </Link>
        ))}
      </div> : <p style={{ ...muted, margin: 0 }}>No new updates available.</p>}
    </section>
  )
}

export default function StudentDashboardPage() {
  const { user, dbUser, loading: authLoading, signOut } = useUser()
  const [data, setData] = useState({ tests: [], attempts: [], jobs: [], results: [], admitcards: [], answerkeys: [] })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [loggingOut, setLoggingOut] = useState(false)

  useEffect(() => {
    if (authLoading) return
    if (!user) return
    let active = true
    async function loadDashboard() {
      setLoading(true)
      setError('')
      const supabase = createClient()
      const [tests, attempts, jobs, results, admitcards, answerkeys] = await Promise.all([
        supabase.from('mock_tests').select('id,title,duration_minutes,total_questions,test_type,subject_id,topic_id,created_at').order('created_at', { ascending: false }).limit(12),
        supabase.from('mock_test_attempts').select('id,test_id,test_title,subject_name,topic_name,status,started_at,submitted_at,duration_seconds,total_questions,correct_count,wrong_count,skipped_count,accuracy,marks_obtained,max_marks').eq('status', 'submitted').order('submitted_at', { ascending: false }).limit(50),
        supabase.from('jobs').select('id,title,created_at,job_categories(slug)').order('created_at', { ascending: false }).limit(4),
        supabase.from('results').select('id,title,created_at,result_categories(slug)').order('created_at', { ascending: false }).limit(4),
        supabase.from('admitcards').select('id,title,created_at,admitcard_categories(slug)').order('created_at', { ascending: false }).limit(4),
        supabase.from('answerkeys').select('id,title,created_at,answerkey_categories(slug)').order('created_at', { ascending: false }).limit(4),
      ])
      if (!active) return
      const failures = [tests.error, attempts.error, jobs.error, results.error, admitcards.error, answerkeys.error].filter(Boolean)
      if (failures.length) setError('Some dashboard data could not be loaded. Please refresh and try again.')
      setData({
        tests: tests.data || [],
        attempts: attempts.data || [],
        jobs: (jobs.data || []).map(x => ({ ...x, href: '/jobs/' + (x.job_categories?.slug || 'all') + '/' + x.id })),
        results: (results.data || []).map(x => ({ ...x, href: '/results/' + (x.result_categories?.slug || 'all') + '/' + x.id })),
        admitcards: (admitcards.data || []).map(x => ({ ...x, href: '/admitcard/' + (x.admitcard_categories?.slug || 'all') + '/' + x.id })),
        answerkeys: (answerkeys.data || []).map(x => ({ ...x, href: '/answerkey/' + (x.answerkey_categories?.slug || 'all') + '/' + x.id })),
      })
      setLoading(false)
    }
    loadDashboard()
    return () => { active = false }
  }, [user, authLoading])

  const totalTime = data.attempts.reduce((sum, item) => sum + Number(item.duration_seconds || 0), 0)
  const averageAccuracy = data.attempts.length
    ? Math.round(data.attempts.reduce((sum, item) => sum + Number(item.accuracy || 0), 0) / data.attempts.length)
    : 0
  const subjectRows = useMemo(() => classify(data.attempts, 'subject_id', 'subject_name'), [data.attempts])
  const topicRows = useMemo(() => classify(data.attempts, 'topic_id', 'topic_name'), [data.attempts])
  const strongRows = [...subjectRows.filter(x => x.accuracy >= 80), ...topicRows.filter(x => x.accuracy >= 80)]
  const moderateRows = [...subjectRows.filter(x => x.accuracy >= 60 && x.accuracy < 80), ...topicRows.filter(x => x.accuracy >= 60 && x.accuracy < 80)]
  const weakRows = [...subjectRows.filter(x => x.accuracy < 60), ...topicRows.filter(x => x.accuracy < 60)]

  async function handleLogout() {
    if (loggingOut) return
    setLoggingOut(true)
    try {
      await signOut()
      window.location.replace('/')
    } catch {
      setError('Logout could not be completed. Please try again.')
      setLoggingOut(false)
    }
  }

  if (authLoading || !user) return <main style={{ minHeight: '60vh', display: 'grid', placeItems: 'center', color: '#475569' }}>Checking student session…</main>

  return (
    <div className="page-wrapper" style={{ background: '#f5f7fb', minHeight: '100vh' }}>
      <Navbar />
      <main style={{ maxWidth: 1180, width: '100%', padding: '24px 16px 42px', margin: '0 auto', boxSizing: 'border-box', display: 'grid', gap: 16 }}>
        <section style={{ ...panel, background: '#26075F', color: '#fff', border: 0, padding: 22 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16, flexWrap: 'wrap' }}>
            <div style={{ minWidth: 0 }}>
              <p style={{ margin: '0 0 6px', color: '#cbd5e1', fontSize: 12, fontWeight: 700, letterSpacing: '.08em', textTransform: 'uppercase' }}>Student dashboard</p>
              <h1 style={{ margin: 0, fontSize: 'clamp(22px,4vw,30px)', lineHeight: 1.2 }}>Welcome, {dbUser?.name || user.user_metadata?.full_name || 'Student'}</h1>
              <p style={{ margin: '8px 0 0', color: '#dbeafe', fontSize: 13 }}>{dbUser?.education || 'Education not added'} · {dbUser?.district || 'District'}{dbUser?.state ? ', ' + dbUser.state : ''}</p>
              <p style={{ margin: '4px 0 0', color: '#cbd5e1', fontSize: 12 }}>{user.email}</p>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <Link href="/complete-profile" style={{ borderRadius: 9, padding: '9px 12px', background: '#fff', color: '#26075F', fontWeight: 800, fontSize: 12, textDecoration: 'none' }}>Edit profile</Link>
              <button onClick={handleLogout} disabled={loggingOut} style={{ borderRadius: 9, padding: '9px 12px', background: 'rgba(255,255,255,.12)', border: '1px solid rgba(255,255,255,.35)', color: '#fff', fontWeight: 800, fontSize: 12, cursor: 'pointer' }}>{loggingOut ? 'Signing out…' : 'Logout'}</button>
            </div>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: 16 }}>
            {(dbUser?.interested_jobs || '').split(',').map(x => x.trim()).filter(Boolean).slice(0, 5).map(x => <span key={x} style={{ background: 'rgba(255,255,255,.13)', border: '1px solid rgba(255,255,255,.18)', borderRadius: 999, padding: '5px 9px', fontSize: 11 }}>{x}</span>)}
          </div>
        </section>

        {error && <div role="alert" style={{ background: '#fff7ed', border: '1px solid #fed7aa', color: '#9a3412', padding: 12, borderRadius: 10, fontSize: 13 }}>{error}</div>}

        <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(155px,1fr))', gap: 12 }}>
          {[
            ['Tests completed', data.attempts.length, 'Attempt history'],
            ['Time spent', durationLabel(totalTime), 'Across completed tests'],
            ['Average accuracy', averageAccuracy + '%', 'Correct answers'],
            ['Available mock tests', data.tests.length, 'Ready to practice'],
          ].map(([label, value, hint]) => <div key={label} style={panel}>
            <p style={{ ...muted, margin: 0 }}>{label}</p>
            <p style={{ color: '#26075F', fontSize: 26, fontWeight: 900, margin: '8px 0 3px' }}>{loading ? '…' : value}</p>
            <p style={{ ...muted, fontSize: 11, margin: 0 }}>{hint}</p>
          </div>)}
        </section>

        <section style={{ ...panel }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
            <div><h2 style={{ margin: 0, color: '#26075F', fontSize: 19 }}>Mock Tests</h2><p style={{ ...muted, margin: '4px 0 0' }}>Choose a test and track your time, score and accuracy.</p></div>
            <Link href="/dashboard/mock-test" style={linkStyle}>Browse all tests </Link>
          </div>
          {loading ? <p style={muted}>Loading mock tests…</p> : data.tests.length ? <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', gap: 10 }}>
            {data.tests.slice(0, 8).map(test => <div key={test.id} style={{ border: '1px solid #E8DFF0', borderRadius: 12, padding: 13, background: '#fbfdff' }}>
              <p style={{ margin: '0 0 7px', color: '#26075F', fontWeight: 800, fontSize: 14 }}>{test.title}</p>
              <p style={{ ...muted, fontSize: 11, margin: '0 0 12px' }}>{test.total_questions || 0} questions · {test.duration_minutes || 0} minutes · {test.test_type === 'subject' ? 'Subject test' : 'Mock test'}</p>
              <Link href={'/dashboard/mock-test/instructions?id=' + test.id + '&title=' + encodeURIComponent(test.title)} style={{ ...linkStyle, display: 'inline-block' }}>Start test </Link>
            </div>)}
          </div> : <p style={{ ...muted, margin: 0 }}>No mock tests have been published yet.</p>}
        </section>

        <section style={panel}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', alignItems: 'center', marginBottom: 12 }}>
            <div><h2 style={{ margin: 0, color: '#26075F', fontSize: 19 }}>Latest Updates</h2><p style={{ ...muted, margin: '4px 0 0' }}>Fresh notices from StudentBrief.</p></div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(230px,1fr))', gap: 12 }}>
            <UpdateCard title="Latest Jobs" icon="" href="/jobs" items={data.jobs} tone="#590981" />
            <UpdateCard title="Results" icon="" href="/results" items={data.results} tone="#15803d" />
            <UpdateCard title="Admit Cards" icon="" href="/admitcard" items={data.admitcards} tone="#b45309" />
            <UpdateCard title="Answer Keys" icon="" href="/answerkey" items={data.answerkeys} tone="#be185d" />
          </div>
        </section>

        <section>
          <div style={{ marginBottom: 12 }}><h2 style={{ margin: 0, color: '#26075F', fontSize: 19 }}>Subject & Topic Analysis</h2><p style={{ ...muted, margin: '4px 0 0' }}>Calculated from submitted attempts. Topic insights appear when tests are mapped to a topic.</p></div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(280px,1fr))', gap: 12 }}>
            <PerformanceCard title="Weak Subjects & Topics" description="Below 60% accuracy. Give these areas extra practice." rows={[...weakRows].sort((a,b)=>a.accuracy-b.accuracy)} kind="weak" />
            <PerformanceCard title="Moderate Subjects & Topics" description="60% to 79% accuracy. Improve with regular revision." rows={moderateRows} kind="moderate" />
            <PerformanceCard title="Strong / Expert Subjects & Topics" description="80% or higher. Maintain this performance." rows={strongRows} kind="strong" />
          </div>
        </section>

        <section style={panel}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'center', flexWrap: 'wrap', marginBottom: 12 }}>
            <div><h2 style={{ margin: 0, color: '#26075F', fontSize: 19 }}>Recent Test History</h2><p style={{ ...muted, margin: '4px 0 0' }}>Time spent and result for every completed mock test.</p></div>
            <Link href="/dashboard/mock-test" style={linkStyle}>Practice more </Link>
          </div>
          {loading ? <p style={muted}>Loading history…</p> : data.attempts.length ? <div style={{ display: 'grid', gap: 8 }}>
            {data.attempts.slice(0, 8).map(item => <div key={item.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', borderBottom: '1px solid #edf2f7', padding: '10px 0' }}>
              <div><p style={{ margin: 0, color: '#334155', fontWeight: 800, fontSize: 13 }}>{item.test_title}</p><p style={{ ...muted, fontSize: 11, margin: '4px 0 0' }}>{dateLabel(item.submitted_at)}{item.subject_name ? ' · ' + item.subject_name : ''}{item.topic_name ? ' · ' + item.topic_name : ''}</p></div>
              <div style={{ display: 'flex', gap: 16, alignItems: 'center', fontSize: 12, color: '#475569' }}><span>{durationLabel(item.duration_seconds)}</span><strong style={{ color: '#26075F' }}>{item.accuracy}% accuracy</strong><span>{item.correct_count}/{item.total_questions} correct</span></div>
            </div>)}
          </div> : <p style={{ ...muted, margin: 0 }}>Your completed tests will appear here, including time spent and results.</p>}
        </section>

        <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(180px,1fr))', gap: 12 }}>
          {[
            ['Subject Practice', '', 'Practice topic-wise tests', '/dashboard/subject-mock'],
            ['Mock Test Categories', '', 'Explore available mock tests', '/dashboard/mock-test/category'],
            ['Previous Year Papers', '', 'Practice past papers', '/dashboard/pyp'],
            ['Syllabus', '', 'Explore exam topics', '/syllabus-explorer'],
          ].map(([title, icon, desc, href]) => <Link key={title} href={href} style={{ ...panel, textDecoration: 'none', display: 'block' }}>
            <span style={{ fontSize: 22 }}>{title?.trim()?.slice(0, 1)?.toUpperCase() || 'R'}</span><h3 style={{ color: '#26075F', margin: '8px 0 3px', fontSize: 15 }}>{title}</h3><p style={{ ...muted, margin: 0 }}>{desc}</p>
          </Link>)}
        </section>
      </main>
      <Footer />
    </div>
  )
}
