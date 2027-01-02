import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import Footer from '@/components/layout/Footer'
import StudentFloatingDock from '@/components/layout/StudentFloatingDock'

export const dynamic = 'force-dynamic'

export default async function StudentAttemptResultPage({ params }) {
  const { attemptId } = await params
  const supabase = await createClient()
  const { data: { user }, error } = await supabase.auth.getUser()
  if (error || !user) redirect('/login')

  const { data: profile } = await supabase.from('users').select('role').eq('id', user.id).maybeSingle()
  if (profile?.role !== 'student') redirect('/')

  const [mock, pyq] = await Promise.all([
    supabase.from('mock_test_attempts').select('id,test_title,status,submitted_at,total_questions,correct_count,wrong_count,skipped_count,marks_obtained,max_marks,accuracy').eq('id', attemptId).eq('user_id', user.id).eq('status', 'submitted').maybeSingle(),
    supabase.from('test_engine_attempts').select('id,pyp_id,subject_name,topic_name,status,submitted_at,total_questions,correct_count,wrong_count,skipped_count,marks_obtained,max_marks').eq('id', attemptId).eq('user_id', user.id).eq('test_kind', 'pyp').eq('status', 'submitted').maybeSingle(),
  ])
  let attempt = mock.data ? { ...mock.data, kind: 'Mock' } : pyq.data ? { ...pyq.data, kind: 'PYQ' } : null
  if (!attempt) notFound()
  if (attempt.kind === 'PYQ') {
    const { data: paper } = await supabase.from('pyp').select('exam_name,year,shift').eq('id', attempt.pyp_id).maybeSingle()
    attempt.test_title = [paper?.exam_name, paper?.year, paper?.shift].filter(Boolean).join(' · ') || 'Previous Year Paper'
  }

  const accuracy = Number(attempt.total_questions) > 0 ? Math.round((Number(attempt.correct_count || 0) / Number(attempt.total_questions)) * 100) : 0
  const date = attempt.submitted_at ? new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(attempt.submitted_at)) : 'Date unavailable'
  const score = Number(attempt.marks_obtained || attempt.correct_count || 0)
  const maximum = Number(attempt.max_marks || attempt.total_questions || 0)

  return <div className="page-wrapper sb-student-result" style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', background: '#f5f7fb', fontFamily: 'var(--font-poppins), Poppins, sans-serif' }}>
    <main style={{ width: 'min(100% - 32px, 760px)', margin: '0 auto', padding: '32px 0', flex: 1 }}>
      <Link href="/dashboard" style={{ color: '#244260', fontSize: 12, fontWeight: 700, textDecoration: 'none' }}>← Dashboard</Link>
      <section style={{ marginTop: 24, background: '#fff', border: '1px solid #dfe6ee', borderRadius: 16, padding: 24, boxShadow: '0 4px 16px rgba(20,43,73,.05)' }}>
        <p style={{ margin: 0, color: '#68798d', fontSize: 12, fontWeight: 700, textTransform: 'uppercase' }}>{attempt.kind} Result</p>
        <h1 style={{ margin: '8px 0', color: '#142b49', fontSize: 24, lineHeight: 1.35 }}>{attempt.test_title}</h1>
        <p style={{ margin: 0, color: '#68798d', fontSize: 12 }}>{date}{attempt.subject_name ? ' · ' + attempt.subject_name : ''}{attempt.topic_name ? ' · ' + attempt.topic_name : ''}</p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(120px,1fr))', gap: 16, marginTop: 24 }}>
          {[['Score', maximum ? score + ' / ' + maximum : String(score)],['Accuracy', accuracy + '%'],['Correct', Number(attempt.correct_count || 0)],['Wrong', Number(attempt.wrong_count || 0)],['Skipped', Number(attempt.skipped_count || 0)],['Questions', Number(attempt.total_questions || 0)]].map(([label,value]) => <div key={label} style={{ padding: 16, background: '#f5f7fa', borderRadius: 8 }}><p style={{ margin: 0, color: '#68798d', fontSize: 12 }}>{label}</p><strong style={{ display: 'block', marginTop: 8, color: '#142b49', fontSize: 24 }}>{value}</strong></div>)}
        </div>
      </section>
    </main>
    <StudentFloatingDock />
    <Footer />
  </div>
}
