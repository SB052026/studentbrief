'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import Footer from '@/components/layout/Footer'
import Icon from '@/components/ui/Icon'
import NewtonCradle from '@/components/ui/NewtonCradle'
import StudentFloatingDock from '@/components/layout/StudentFloatingDock'
import { useUser } from '@/components/UserProvider'

const card = { background: '#fff', border: '1px solid #CED4DA', borderRadius: 16, padding: 24, boxShadow: '0 4px 16px rgba(20,43,73,.04)', minWidth: 0 }
const muted = { color: '#68798d', fontSize: 12, lineHeight: 1.6 }
const title = { color: '#212529', fontSize: 24, lineHeight: 1.3, fontWeight: 800, margin: 0 }
const link = { color: '#495057', fontSize: 12, fontWeight: 700, textDecoration: 'none' }
const iconButton = { width: 40, height: 40, minWidth: 40, padding: 8, display: 'inline-grid', placeItems: 'center', border: '1px solid #CED4DA', borderRadius: 8, background: '#fff', color: '#495057', cursor: 'pointer', transition: 'background-color 150ms ease-out, border-color 150ms ease-out, color 150ms ease-out' }

function formatDate(value) {
  if (!value) return 'Date unavailable'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? 'Date unavailable' : new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }).format(date)
}
function scoreLabel(item) {
  const score = Number(item.marks_obtained ?? item.correct_count ?? 0)
  const max = Number(item.max_marks ?? item.total_questions ?? 0)
  return max > 0 ? score + ' / ' + max : String(score)
}
function getStreak(attempts) {
  const days = new Set(attempts.map(item => {
    const date = new Date(item.date || item.submitted_at || item.started_at)
    return Number.isNaN(date.getTime()) ? null : date.toLocaleDateString('en-CA')
  }).filter(Boolean))
  if (!days.size) return 0
  const cursor = new Date()
  const today = cursor.toLocaleDateString('en-CA')
  if (!days.has(today)) cursor.setDate(cursor.getDate() - 1)
  let count = 0
  while (days.has(cursor.toLocaleDateString('en-CA'))) {
    count += 1
    cursor.setDate(cursor.getDate() - 1)
  }
  return count
}
function topicGroups(attempts) {
  const map = new Map()
  for (const row of attempts) {
    for (const [idKey, nameKey] of [['subject_id', 'subject_name'], ['topic_id', 'topic_name']]) {
      const name = row[nameKey]
      const id = row[idKey] || name
      if (!name || !id || !Number(row.total_questions)) continue
      const key = idKey + ':' + id
      const current = map.get(key) || { id: key, name, correct: 0, total: 0, testId: row.test_id || null, pypId: row.pyp_id || null }
      current.correct += Number(row.correct_count || 0)
      current.total += Number(row.total_questions || 0)
      current.testId ||= row.test_id || null
      current.pypId ||= row.pyp_id || null
      map.set(key, current)
    }
  }
  return [...map.values()].filter(x => x.total > 0).map(x => ({ ...x, accuracy: Math.round(x.correct / x.total * 100) })).sort((a,b) => a.accuracy - b.accuracy)
}

function TopicPanel({ label, range, items, tone, practice }) {
  return <section style={card}>
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
      <h3 style={{ color: '#212529', fontSize: 16, margin: 0 }}>{label}</h3>
      <span style={{ background: tone + '14', color: tone, borderRadius: 8, padding: 8, fontSize: 12, fontWeight: 800 }}>{range}</span>
    </div>
    <p style={{ ...muted, margin: '8px 0 16px' }}>{items.length} topics</p>
    {items.length ? <div style={{ display: 'grid', gap: 16 }}>
      {items.slice(0, 6).map(item => <div key={item.id}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}>
          <strong style={{ color: '#343A40', fontSize: 12 }}>{item.name}</strong>
          <strong style={{ color: tone, fontSize: 12 }}>{item.accuracy}%</strong>
        </div>
        <div style={{ height: 8, marginTop: 8, borderRadius: 8, background: '#edf1f5', overflow: 'hidden' }}>
          <div style={{ width: item.accuracy + '%', height: '100%', borderRadius: 8, background: tone }} />
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginTop: 8 }}>
          <span style={muted}>{item.correct} / {item.total} correct</span>
          {practice && <Link href={item.pypId ? '/dashboard/pyp/' + encodeURIComponent(item.pypId) + '/instructions' : item.testId ? '/dashboard/mock-test/instructions?id=' + encodeURIComponent(item.testId) : '/dashboard/mock-test'} style={link}>Practice →</Link>}
        </div>
      </div>)}
    </div> : <p style={{ ...muted, margin: 0 }}>अभी पर्याप्त mapped question attempts नहीं हैं। Practice करने के बाद यहाँ topic accuracy दिखेगी।</p>}
  </section>
}

function UpdateGroup({ heading, href, items, accent }) {
  return <section style={{ ...card, padding: 16 }}>
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 16 }}>
      <h3 style={{ color: '#212529', fontSize: 16, margin: 0 }}>{heading}</h3>
      <Link href={href} style={link}>All →</Link>
    </div>
    {items.length ? <div style={{ display: 'grid', gap: 16 }}>
      {items.slice(0, 3).map(item => <Link key={item.id} href={item.href} style={{ display: 'block', borderLeft: '4px solid ' + accent, paddingLeft: 12, textDecoration: 'none' }}>
        <strong style={{ color: '#343A40', fontSize: 12, lineHeight: 1.5 }}>{item.title}</strong>
        <p style={{ ...muted, margin: '8px 0 0' }}>{formatDate(item.created_at)}</p>
      </Link>)}
    </div> : <p style={{ ...muted, margin: 0 }}>No updates.</p>}
  </section>
}

export default function StudentDashboardPage() {
  const { user, dbUser, loading: authLoading, signOut } = useUser()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [loggingOut, setLoggingOut] = useState(false)
  const [now, setNow] = useState(0)

  useEffect(() => {
    if (authLoading || !user) return
    let active = true
    fetch('/api/dashboard/student', { cache: 'no-store', credentials: 'same-origin' })
      .then(async response => {
        const payload = await response.json().catch(() => ({}))
        if (!response.ok || !payload.ok) throw new Error(payload.error || 'Dashboard data could not be loaded.')
        return payload
      })
      .then(payload => { if (active) setData(payload) })
      .catch(() => { if (active) setError('Dashboard data load नहीं हो पाया। Refresh करके दोबारा कोशिश करें।') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [authLoading, user])

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  async function logout(event) {
    event.preventDefault()
    if (loggingOut) return
    setLoggingOut(true)
    try {
      await signOut()
      window.location.replace('/')
    } catch {
      setError('Logout पूरा नहीं हुआ। दोबारा कोशिश करें।')
      setLoggingOut(false)
    }
  }

  const attempts = data?.attempts || []
  const totalCorrect = attempts.reduce((sum, x) => sum + Number(x.correct_count || 0), 0)
  const totalQuestions = attempts.reduce((sum, x) => sum + Number(x.total_questions || 0), 0)
  const averageAccuracy = totalQuestions ? Math.round(totalCorrect / totalQuestions * 100) : null
  const streak = getStreak(attempts)
  const topics = topicGroups(attempts)
  const weak = topics.filter(x => x.accuracy < 50)
  const moderate = topics.filter(x => x.accuracy >= 50 && x.accuracy < 80)
  const perfect = topics.filter(x => x.accuracy >= 80)
  const activity = [...(data?.activity || []).map(x => ({ ...x, label: x.test_title || x.test_type || 'Study activity', date: x.created_at })), ...attempts.map(x => ({ id: 'attempt-' + x.id, label: (x.kind || 'Test') + ' completed: ' + x.test_title, date: x.date || x.submitted_at }))].filter(x => x.date && now > 0 && now - new Date(x.date).getTime() <= 90 * 86400000).sort((a,b) => new Date(b.date) - new Date(a.date)).slice(0, 12)

  const live = data?.liveSchedule
  const liveDate = live ? (data.liveSchedule.start_at || data.upcomingLiveTest?.test_date) : null
  const liveStart = liveDate ? new Date(liveDate).getTime() : 0
  const remaining = Math.max(0, Math.floor((liveStart - now) / 1000))
  const countdown = remaining > 0 ? [Math.floor(remaining / 86400), Math.floor((remaining % 86400) / 3600), Math.floor((remaining % 3600) / 60), remaining % 60].map(x => String(x).padStart(2, '0')).join(':') : 'Starting soon'

  if (authLoading || loading) return <main className="sb-student-entry" style={{ minHeight: '60vh', display: 'grid', placeItems: 'center', color: '#6C757D', fontFamily: 'var(--font-poppins), Poppins, sans-serif' }}><NewtonCradle label="Loading student dashboard" /></main>
  if (!user) return <main style={{ minHeight: '60vh', display: 'grid', placeItems: 'center', fontFamily: 'var(--font-poppins), Poppins, sans-serif' }}><section style={card}><h1 style={title}>Student sign in required</h1><Link href="/login" style={link}>Login to continue</Link></section></main>

  return <div className="page-wrapper student-dashboard-shell" style={{ minHeight: '100vh', background: '#f4f6f9', color: '#1b2f49', fontFamily: 'var(--font-poppins), Poppins, sans-serif' }}>
    <header style={{ position: 'sticky', top: 0, zIndex: 100, background: '#212529', borderBottom: '4px solid #CED4DA', boxShadow: '0 4px 16px rgba(20,43,73,.12)' }}>
      <div className="student-dashboard-header-inner" style={{ width: 'min(calc(100% - 32px), 1200px)', minHeight: 72, margin: '0 auto', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16 }}>
        <Link href="/dashboard" style={{ color: '#fff', textDecoration: 'none', fontSize: 24, fontWeight: 900 }}>Student<span style={{ color: '#ADB5BD' }}>Brief</span></Link>
        <details style={{ position: 'relative' }}>
          <summary style={{ listStyle: 'none', display: 'flex', alignItems: 'center', gap: 8, padding: 8, borderRadius: 8, color: '#fff', cursor: 'pointer', border: '1px solid rgba(255,255,255,.28)' }}>
            <span style={{ width: 32, height: 32, borderRadius: 8, display: 'grid', placeItems: 'center', background: 'rgba(255,255,255,.14)' }}><Icon name="user" size={24} label="Profile"/></span>
            <span style={{ fontSize: 12, fontWeight: 700 }}>{dbUser?.name || 'Profile'}</span><Icon name="chevron" size={16}/>
          </summary>
          <nav aria-label="Profile menu" style={{ position: 'absolute', right: 0, top: 'calc(100% + 8px)', width: 192, padding: 8, display: 'grid', gap: 8, background: '#fff', border: '1px solid #CED4DA', borderRadius: 8, boxShadow: '0 12px 32px rgba(20,43,73,.16)' }}>
            <Link href="/dashboard" style={{ color: '#343A40', fontSize: 12, fontWeight: 700, padding: 8, textDecoration: 'none' }}>Home</Link>
            <Link href="/contact" style={{ color: '#343A40', fontSize: 12, fontWeight: 700, padding: 8, textDecoration: 'none' }}>Contact Us</Link>
            <Link href="/" onClick={logout} aria-disabled={loggingOut} style={{ color: '#a13b32', fontSize: 12, fontWeight: 700, padding: 8, textDecoration: 'none', pointerEvents: loggingOut ? 'none' : 'auto' }}>{loggingOut ? 'Signing out…' : 'Logout'}</Link>
          </nav>
        </details>
      </div>
    </header>

    <main className="student-dashboard-main" style={{ width: 'min(calc(100% - 32px), 1200px)', margin: '0 auto', padding: '32px 0', display: 'grid', gap: 24 }}>

      <section className="student-dashboard-welcome" style={{ ...card, background: '#212529', borderColor: '#212529', color: '#fff', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
        <div>
          <p style={{ margin: 0, color: '#ADB5BD', fontSize: 12, fontWeight: 800, letterSpacing: '.08em', textTransform: 'uppercase' }}>Exam preparation</p>
          <h1 style={{ margin: '8px 0', color: '#fff', fontSize: 40, lineHeight: 1.2 }}>Welcome, {dbUser?.name || 'Student'}</h1>
          <p style={{ margin: 0, color: '#DEE2E6', fontSize: 16 }}>Your practice and progress.</p>
        </div>
        <Link href="/complete-profile" aria-label="Edit profile" title="Edit profile" style={{ ...iconButton, background: '#fff', borderColor: '#fff' }}><Icon name="edit" size={20}/></Link>
      </section>

      {live && <section className="student-dashboard-live" aria-label="Upcoming Live Test" style={{ ...card, background: '#212529', color: '#fff', borderColor: '#212529', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, padding: 16 }}><div style={{ minWidth: 0, flex: '1 1 180px' }}><p style={{ margin: 0, color: '#ADB5BD', fontSize: 12, fontWeight: 800 }}>LIVE TEST</p><h2 style={{ margin: '8px 0', color: '#fff', fontSize: 16, lineHeight: 1.4, overflowWrap: 'anywhere' }}>{data.upcomingLiveTest?.title || 'Live Test'}</h2><p style={{ margin: 0, color: '#DEE2E6', fontSize: 16, fontWeight: 900, fontVariantNumeric: 'tabular-nums' }}>{countdown}</p><p style={{ ...muted, color: '#DEE2E6', margin: '8px 0 0' }}>{formatDate(liveDate)} · {data.liveSchedule.duration_minutes} minutes</p></div><Link href="/live-test" style={{ display: 'inline-block', color: '#fff', fontSize: 12, fontWeight: 800, padding: 8, border: '1px solid rgba(255,255,255,.3)', borderRadius: 8, flex: '0 0 auto' }}>Details →</Link></section>}

      {error && <div role="alert" style={{ ...card, color: '#495057', borderColor: '#CED4DA', background: '#E9ECEF', fontSize: 12 }}>{error}</div>}

      <style jsx>{`
      .student-dashboard-shell { min-width: 0; overflow-x: clip; }
      .student-dashboard-main { min-width: 0; box-sizing: border-box; }
      .student-dashboard-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); align-items: stretch; gap: 24px; min-width: 0; width: 100%; box-sizing: border-box; }
      .student-dashboard-grid > * { min-width: 0; max-width: 100%; height: 100%; box-sizing: border-box; overflow-wrap: break-word; align-self: stretch; }
      .student-dashboard-grid section, .student-dashboard-grid a, .student-dashboard-grid div { box-sizing: border-box; min-width: 0; }
      .student-dashboard-grid h1, .student-dashboard-grid h2, .student-dashboard-grid h3, .student-dashboard-grid p, .student-dashboard-grid strong, .student-dashboard-grid span, .student-dashboard-grid time { overflow-wrap: break-word; }
      .student-dashboard-welcome, .student-dashboard-live { width: 100%; min-width: 0; box-sizing: border-box; }
      .student-dashboard-welcome { padding: 24px; }
      .student-dashboard-live { min-height: 0; padding: 16px; }
      @media (min-width: 1024px) {
        .student-dashboard-main { padding-top: 32px; padding-bottom: 32px; }
        .student-dashboard-grid { gap: 24px; }
      }
      @media (min-width: 768px) and (max-width: 1023px) {
        .student-dashboard-main { padding-top: 24px; padding-bottom: 24px; }
        .student-dashboard-grid { gap: 16px; }
        .student-dashboard-grid > * { padding: 16px !important; }
      }
      @media (max-width: 767px) {
        .student-dashboard-main { padding-top: 16px !important; padding-bottom: 16px !important; gap: 8px !important; }
        .student-dashboard-welcome { padding: 8px !important; gap: 8px !important; align-items: flex-start !important; }
        .student-dashboard-welcome h1 { font-size: 24px !important; line-height: 1.3 !important; }
        .student-dashboard-welcome > div { min-width: 0; width: 100%; }
        .student-dashboard-welcome > a { padding: 8px !important; }
        .student-dashboard-live { padding: 8px !important; gap: 8px !important; align-items: flex-start !important; }
        .student-dashboard-live > div { flex-basis: 100% !important; }
        .student-dashboard-live > a { white-space: normal; }
        .student-dashboard-grid { grid-template-columns: minmax(0, 1fr) !important; gap: 8px !important; }
        .student-dashboard-grid > * { width: 100%; padding: 8px !important; }
        .student-dashboard-grid section > div[style*="grid-template-columns"],
        .student-dashboard-grid [style*="grid-template-columns: repeat(auto-fit"] { grid-template-columns: minmax(0, 1fr) !important; }
        .student-dashboard-grid [style*="grid-template-columns: minmax(0,1fr) auto"] { grid-template-columns: minmax(0, 1fr) !important; }
        .student-dashboard-grid [style*="white-space: nowrap"] { white-space: normal !important; }
        .student-dashboard-grid time { white-space: normal !important; }
      }
    `}</style>
      <div className="student-dashboard-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', alignItems: 'stretch', gridAutoRows: 'minmax(0, auto)', gap: 24, minWidth: 0, boxSizing: 'border-box', overflowWrap: 'anywhere' }}>
      <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(208px,1fr))', gap: 16 }}>
        {[
          ['Total Attempted', attempts.length, 'Mock Tests + PYQs', 'book'],
          ['Avg. Accuracy', averageAccuracy === null ? '—' : averageAccuracy + '%', totalQuestions ? totalQuestions + ' questions checked' : 'No submitted attempts yet', 'chart'],
          ['Best Score', attempts.length ? scoreLabel(attempts.reduce((a,b) => Number(b.marks_obtained ?? b.correct_count ?? 0) > Number(a.marks_obtained ?? a.correct_count ?? 0) ? b : a)) : '—', 'Highest saved result', 'chart'],
          ['Study Streak', streak + ' days', 'Consecutive active days', 'calendar'],
        ].map(([label,value,hint,icon]) => <div key={label} style={card}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><p style={{ ...muted, margin: 0 }}>{label}</p><span style={{ width: 40, height: 40, borderRadius: 8, background: '#E9ECEF', display: 'grid', placeItems: 'center', color: '#495057' }}><Icon name={icon} size={24}/></span></div>
          <p style={{ margin: '16px 0 8px', color: '#212529', fontSize: 24, fontWeight: 900 }}>{value}</p><p style={{ ...muted, margin: 0 }}>{hint}</p>
        </div>)}
      </section>

      <section>
        <div style={{ marginBottom: 16 }}><h2 style={title}>Accuracy breakdown</h2><p style={{ ...muted, margin: '8px 0 0' }}>Based on submitted answers.</p></div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(240px,1fr))', gap: 16 }}>
          <TopicPanel label="Weak" range="Below 50%" items={weak} tone="#b5473b" practice/>
          <TopicPanel label="Moderate" range="50%–79%" items={moderate} tone="#6C757D"/>
          <TopicPanel label="Perfect" range="80%+" items={perfect} tone="#6C757D"/>
        </div>
      </section>

      <section style={card}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
          <div><h2 style={title}>Attempted Mock Tests & PYQs</h2><p style={{ ...muted, margin: '8px 0 0' }}>Recent submissions.</p></div>
          <span style={{ ...muted, fontWeight: 700 }}>{attempts.length} attempts</span>
        </div>
        {attempts.length ? <div style={{ display: 'grid', gap: 8 }}>
          {attempts.slice(0, 12).map(item => <div key={item.id} style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) auto', alignItems: 'center', gap: 16, padding: 16, border: '1px solid #CED4DA', borderRadius: 8 }}>
            <div style={{ minWidth: 0 }}><strong style={{ color: '#343A40', fontSize: 16 }}>{item.test_title || 'Practice attempt'}</strong><p style={{ ...muted, margin: '8px 0 0' }}>{item.kind} · {formatDate(item.date)} · Score {scoreLabel(item)}</p></div>
            <div style={{ textAlign: 'right' }}><strong style={{ display: 'block', color: '#212529', fontSize: 16 }}>{item.accuracy === null ? '—' : item.accuracy + '%'}</strong><Link href={'/dashboard/attempts/' + encodeURIComponent(item.id)} style={link}>View Result →</Link></div>
          </div>)}
        </div> : <div style={{ textAlign: 'center', padding: 24, borderRadius: 8, background: '#E9ECEF' }}><p style={{ ...muted, margin: 0 }}>अभी कोई saved attempt नहीं है। पहला Mock Test या PYQ पूरा करने के बाद आपका result यहाँ दिखेगा।</p></div>}
      </section>

      <section>
        <div style={{ marginBottom: 16 }}><h2 style={title}>Browse Mock Tests & PYQs</h2><p style={{ ...muted, margin: '8px 0 0' }}>Choose your next practice.</p></div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(240px,1fr))', gap: 16 }}>
          <Link href="/dashboard/mock-test" style={{ ...card, textDecoration: 'none', transition: 'transform 150ms ease-out, box-shadow 150ms ease-out' }}><Icon name="book" size={24}/><h3 style={{ color: '#212529', fontSize: 16, margin: '16px 0 8px' }}>Mock Tests</h3><p style={{ ...muted, margin: 0 }}>Timed practice tests.</p><span style={{ ...link, display: 'block', marginTop: 16 }}>Browse →</span></Link>
          <Link href="/dashboard/pyp" style={{ ...card, textDecoration: 'none', transition: 'transform 150ms ease-out, box-shadow 150ms ease-out' }}><Icon name="book" size={24}/><h3 style={{ color: '#212529', fontSize: 16, margin: '16px 0 8px' }}>Previous Year Papers</h3><p style={{ ...muted, margin: 0 }}>Previous-year questions.</p><span style={{ ...link, display: 'block', marginTop: 16 }}>Browse →</span></Link>

        </div>
      </section>

      <section>
        <div style={{ marginBottom: 16 }}><h2 style={title}>Latest Updates</h2><p style={{ ...muted, margin: '8px 0 0' }}>Latest published updates.</p></div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', gap: 16 }}>
          <UpdateGroup heading="Latest Jobs" href="/jobs" items={data?.updates?.jobs || []} accent="#495057"/>
          <UpdateGroup heading="Results" href="/results" items={data?.updates?.results || []} accent="#6C757D"/>
          <UpdateGroup heading="Admit Cards" href="/admitcard" items={data?.updates?.admitcards || []} accent="#6C757D"/>
          <UpdateGroup heading="Answer Keys" href="/answerkey" items={data?.updates?.answerkeys || []} accent="#6C757D"/>
        </div>
      </section>

      <section style={card}>
        <div style={{ marginBottom: 16 }}><h2 style={title}>Recent Activity</h2><p style={{ ...muted, margin: '8px 0 0' }}>Last 90 days.</p></div>
        {activity.length ? <div style={{ display: 'grid', gap: 16 }}>
          {activity.map(item => <div key={item.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 16, borderBottom: '1px solid #CED4DA', paddingBottom: 16 }}><span style={{ color: '#343A40', fontSize: 12, fontWeight: 700 }}>{item.label}</span><time style={{ ...muted, whiteSpace: 'nowrap' }}>{formatDate(item.date)}</time></div>)}
        </div> : <p style={{ ...muted, margin: 0 }}>Last 90 days में कोई activity record नहीं मिली।</p>}
      </section>
      </div>
    </main>
    {dbUser?.role === 'student' ? <StudentFloatingDock /> : null}
    <Footer />
  </div>
}
