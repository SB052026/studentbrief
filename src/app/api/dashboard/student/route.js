import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const NO_STORE = { 'Cache-Control': 'private, no-store, max-age=0' }

export async function GET() {
  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) {
    return NextResponse.json({ ok: false, error: 'Sign in required.' }, { status: 401, headers: NO_STORE })
  }

  const { data: profile, error: profileError } = await supabase
    .from('users').select('role').eq('id', user.id).maybeSingle()
  if (profileError || profile?.role !== 'student') {
    return NextResponse.json({ ok: false, error: 'Student access required.' }, { status: 403, headers: NO_STORE })
  }

  const since = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString()
  const now = new Date().toISOString()

  const [testsRes, mockAttemptsRes, pyqAttemptsRes, activityRes, jobsRes, resultsRes, admitcardsRes, answerkeysRes, scheduleRes, liveTestRes] = await Promise.all([
    supabase.from('mock_tests').select('id,title,duration_minutes,total_questions,test_type,subject_id,topic_id,created_at').order('created_at', { ascending: false }).limit(12),
    supabase.from('mock_test_attempts').select('id,user_id,test_id,test_title,subject_id,subject_name,topic_id,topic_name,status,started_at,submitted_at,duration_seconds,total_questions,correct_count,wrong_count,skipped_count,accuracy,marks_obtained,max_marks').eq('user_id', user.id).eq('status', 'submitted').order('submitted_at', { ascending: false }).limit(100),
    supabase.from('test_engine_attempts').select('id,user_id,test_kind,pyp_id,status,started_at,submitted_at,duration_seconds,total_questions,correct_count,wrong_count,skipped_count,marks_obtained,max_marks,subject_name,topic_name').eq('user_id', user.id).eq('test_kind', 'pyp').eq('status', 'submitted').order('submitted_at', { ascending: false }).limit(100),
    supabase.from('user_activity').select('id,test_id,test_type,test_title,created_at').eq('user_id', user.id).gte('created_at', since).order('created_at', { ascending: false }).limit(50),
    supabase.from('jobs').select('id,title,created_at,job_categories(slug)').order('created_at', { ascending: false }).limit(4),
    supabase.from('results').select('id,title,created_at,result_categories(slug)').order('created_at', { ascending: false }).limit(4),
    supabase.from('admitcards').select('id,title,created_at,admitcard_categories(slug)').order('created_at', { ascending: false }).limit(4),
    supabase.from('answerkeys').select('id,title,created_at,answerkey_categories(slug)').order('created_at', { ascending: false }).limit(4),
    supabase.from('live_test_schedule').select('start_at,duration_minutes,is_enabled').eq('id', 1).maybeSingle(),
    supabase.from('live_tests').select('id,title,test_date,duration_minutes,status').gte('test_date', now).order('test_date', { ascending: true }).limit(1),
  ])

  const failures = [testsRes, mockAttemptsRes, pyqAttemptsRes, activityRes, jobsRes, resultsRes, admitcardsRes, answerkeysRes, scheduleRes, liveTestRes].filter(x => x.error)
  if (failures.length) {
    return NextResponse.json({ ok: false, error: 'Dashboard data is temporarily unavailable.' }, { status: 503, headers: NO_STORE })
  }

  const pypIds = [...new Set((pyqAttemptsRes.data || []).map(x => x.pyp_id).filter(Boolean))]
  const pypTitles = new Map()
  if (pypIds.length) {
    const { data: papers, error } = await supabase.from('pyp').select('id,exam_name,year,shift').in('id', pypIds)
    if (error) return NextResponse.json({ ok: false, error: 'PYQ history is temporarily unavailable.' }, { status: 503, headers: NO_STORE })
    for (const paper of papers || []) pypTitles.set(paper.id, [paper.exam_name, paper.year, paper.shift].filter(Boolean).join(' · '))
  }

  const mockAttempts = (mockAttemptsRes.data || []).map(row => ({
    ...row,
    kind: 'Mock',
    accuracy: Number(row.total_questions) > 0 ? Math.round((Number(row.correct_count || 0) / Number(row.total_questions)) * 100) : null,
    date: row.submitted_at || row.started_at,
    resultHref: '/dashboard/mock-test/' + encodeURIComponent(row.test_id || ''),
  }))
  const pyqAttempts = (pyqAttemptsRes.data || []).map(row => ({
    ...row,
    test_title: pypTitles.get(row.pyp_id) || 'Previous Year Paper',
    kind: 'PYQ',
    accuracy: Number(row.total_questions) > 0 ? Math.round((Number(row.correct_count || 0) / Number(row.total_questions)) * 100) : null,
    date: row.submitted_at || row.started_at,
    resultHref: '/dashboard/pyp/result/' + encodeURIComponent(row.id),
  }))

  const updates = {
    jobs: (jobsRes.data || []).map(x => ({ ...x, href: '/jobs/' + (x.job_categories?.slug || 'all') + '/' + x.id })),
    results: (resultsRes.data || []).map(x => ({ ...x, href: '/results/' + (x.result_categories?.slug || 'all') + '/' + x.id })),
    admitcards: (admitcardsRes.data || []).map(x => ({ ...x, href: '/admitcard/' + (x.admitcard_categories?.slug || 'all') + '/' + x.id })),
    answerkeys: (answerkeysRes.data || []).map(x => ({ ...x, href: '/answerkey/' + (x.answerkey_categories?.slug || 'all') + '/' + x.id })),
  }

  return NextResponse.json({
    ok: true,
    tests: testsRes.data || [],
    attempts: [...mockAttempts, ...pyqAttempts].sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0)),
    mockAttempts,
    activity: activityRes.data || [],
    updates,
    liveSchedule: scheduleRes.data?.is_enabled ? scheduleRes.data : null,
    upcomingLiveTest: liveTestRes.data?.[0] || null,
    since,
  }, { headers: NO_STORE })
}
