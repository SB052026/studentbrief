'use client'

import NewtonCradle from '@/components/ui/NewtonCradle'
import StudentFloatingDock from '@/components/layout/StudentFloatingDock'

import { useEffect, useRef, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { shuffleArray, formatTime } from '@/lib/utils'
import { useRouter } from 'next/navigation'
import { submitPublicEvent } from '@/lib/submitPublicEvent'

function safePyqBackHref(value) {
  return typeof value === 'string' && value.startsWith('/pyqs/') && !value.startsWith('//') && !value.includes('\\')
    ? value
    : '/dashboard/pyp'
}

export default function PypPracticePage({ params, searchParams }) {
  const [pypId, setPypId] = useState(null)
  const [examSlug, setExamSlug] = useState(null)
  const [subject, setSubject] = useState(null)
  const [topic, setTopic] = useState(null)
  const [backHref, setBackHref] = useState('/dashboard/pyp')
  const [paper, setPaper] = useState(null)
  const [questions, setQuestions] = useState([])
  const [currentIndex, setCurrentIndex] = useState(0)
  const [answers, setAnswers] = useState({})
  const [markedReview, setMarkedReview] = useState({})
  const [submitted, setSubmitted] = useState(false)
  const [score, setScore] = useState(0)
  const [selectedCategory, setSelectedCategory] = useState('General')
  const [language, setLanguage] = useState('en')
  const [isGuest, setIsGuest] = useState(false)
  const [guestResult, setGuestResult] = useState(null)
  const [submitError, setSubmitError] = useState('')
  const submittingRef = useRef(false)
  const submissionKeyRef = useRef(null)
  const [loading, setLoading] = useState(true)
  const [timeLeft, setTimeLeft] = useState(0)
  const [siteSettings, setSiteSettings] = useState({ logo_url: '' })
  const [showSidebar, setShowSidebar] = useState(false)
  const startedAtRef = useRef(Date.now())
  const questionStartedAtRef = useRef(Date.now())
  const questionTimesRef = useRef({})
  const [questionTimes, setQuestionTimes] = useState({})
  const analyticsStartedRef = useRef(false)
  const router = useRouter()

  useEffect(() => {
    async function fetchSettings() {
      try {
        const cached = sessionStorage.getItem('sb_site_settings')
        if (cached) { setSiteSettings(prev => ({ ...prev, ...JSON.parse(cached) })); return }
        const supabase = createClient()
        const { data } = await supabase.from('site_settings').select('*')
        const obj = {}
        data?.forEach(s => { obj[s.key] = s.value })
        setSiteSettings(prev => ({ ...prev, ...obj }))
      } catch(e) {}
    }
    fetchSettings()
  }, [])

  useEffect(() => {
    if (!paper || !pypId || !questions.length || !isGuest || analyticsStartedRef.current) return
    analyticsStartedRef.current = true
    const ua = navigator.userAgent
    const device = /Android/i.test(ua) ? 'Android' : /iPhone|iPad/i.test(ua) ? 'iOS' : /Windows/i.test(ua) ? 'Windows' : /Mac/i.test(ua) ? 'macOS' : /Linux/i.test(ua) ? 'Linux' : 'Unknown'
    void submitPublicEvent('analytics_event', {
      service: 'PYQ', item_title: paper.exam_name || 'Previous Year Paper',
      action: 'test_start', page: window.location.pathname, device,
    }).catch(() => {})
  }, [paper, pypId, questions.length, isGuest])

  useEffect(() => {
    let active = true
    async function load() {
      try {
        const [resolvedParams, resolvedSearchParams] = await Promise.all([params, searchParams || Promise.resolve({})])
        if (!active) return
        const selectedExamSlug = resolvedSearchParams.exam || null
        const selectedSubject = typeof resolvedSearchParams.subject === 'string' ? resolvedSearchParams.subject.trim() : null
        const selectedTopic = typeof resolvedSearchParams.topic === 'string' ? resolvedSearchParams.topic.trim() : null
        const resolvedPypId = resolvedParams.id
        setExamSlug(selectedExamSlug)
        setSubject(selectedSubject || null)
        setTopic(selectedTopic || null)
        setBackHref(safePyqBackHref(resolvedSearchParams.back))
        setPypId(resolvedPypId)

        const supabase = createClient()
        let paperQuery = supabase.from('pyp').select('*').eq('id', resolvedPypId)
        if (selectedExamSlug) paperQuery = paperQuery.eq('exam_slug', selectedExamSlug)
        const { data: paperData, error: paperError } = await paperQuery.single()
        if (!active) return
        if (paperError || !paperData) {
          setSubmitError('Previous year paper इस exam के लिए उपलब्ध नहीं है।')
          return
        }

        const { data: authData, error: authError } = await supabase.auth.getUser()
        if (!active) return
        let user = authData?.user || null
        if (authError) {
          console.warn('PYP auth lookup failed; continuing with guest access.', {
            code: authError.code || null,
            status: authError.status || null,
          })
          user = null
          try {
            await supabase.auth.signOut({ scope: 'local' })
          } catch {}
          if (!active) return
        }
        setIsGuest(!user)

        let questionQuery = supabase
          .from('guest_pyp_questions')
          .select('*')
          .eq('pyp_id', resolvedPypId)
        if (selectedSubject) questionQuery = questionQuery.eq('category', selectedSubject)
        if (selectedTopic) questionQuery = questionQuery.eq('topic', selectedTopic)
        const { data: questionsData, error: questionsError } = await questionQuery
        if (!active) return
        if (questionsError) throw questionsError

        const shuffled = shuffleArray(questionsData || []).map(q => ({
          ...q,
          options: shuffleArray([
            { key: 'A', value: q.option_a, img: q.option_a_image },
            { key: 'B', value: q.option_b, img: q.option_b_image },
            { key: 'C', value: q.option_c, img: q.option_c_image },
            { key: 'D', value: q.option_d, img: q.option_d_image },
          ])
        }))
        setPaper(paperData)
        setTimeLeft(Math.max(1, Number(paperData.duration_minutes) || 90) * 60)
        startedAtRef.current = Date.now()
        questionStartedAtRef.current = Date.now()
        questionTimesRef.current = {}
        setQuestionTimes({})
        setQuestions(shuffled)
      } catch (error) {
        console.error('PYP question dashboard load failed:', error)
        if (active) setSubmitError('PYQ dashboard load नहीं हो पाया। Internet connection जाँचें और दोबारा कोशिश करें।')
      } finally {
        if (active) setLoading(false)
      }
    }
    load()
    return () => { active = false }
  }, [params, searchParams])

  useEffect(() => {
    if (submitted || loading || timeLeft <= 0) return
    const timer = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1) { clearInterval(timer); handleSubmit(); return 0 }
        return prev - 1
      })
    }, 1000)
    return () => clearInterval(timer)
  }, [submitted, loading, timeLeft])

  function recordCurrentQuestionTime() {
    const question = questions[currentIndex]
    if (!question) return
    const elapsed = Math.max(0, Math.floor((Date.now() - questionStartedAtRef.current) / 1000))
    questionTimesRef.current[question.id] = (questionTimesRef.current[question.id] || 0) + elapsed
    setQuestionTimes({ ...questionTimesRef.current })
    questionStartedAtRef.current = Date.now()
  }

  function goToQuestion(nextValue) {
    const nextIndex = typeof nextValue === 'function' ? nextValue(currentIndex) : nextValue
    if (!Number.isInteger(nextIndex) || nextIndex < 0 || nextIndex >= questions.length || nextIndex === currentIndex) return
    recordCurrentQuestionTime()
    setCurrentIndex(nextIndex)
    questionStartedAtRef.current = Date.now()
  }

  function handleAnswer(questionId, optionKey) {
    setAnswers(prev => ({ ...prev, [questionId]: optionKey }))
  }

  function handleMarkReview() {
    setMarkedReview(prev => ({ ...prev, [questions[currentIndex].id]: !prev[questions[currentIndex].id] }))
  }

  async function handleSubmit() {
    if (submittingRef.current || submitted) return
    submittingRef.current = true
    recordCurrentQuestionTime()
    setSubmitError('')
    try {
      const response = await fetch('/api/guest-practice/grade', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        body: JSON.stringify({ kind: 'pyp', testId: pypId, answers, submissionKey: (submissionKeyRef.current ||= window.crypto.randomUUID()), duration_seconds: Math.max(0, Math.floor((Date.now() - startedAtRef.current) / 1000)), ...(subject ? { subject } : {}), ...(topic ? { topic } : {}) }),
      })
      const payload = await response.json().catch(() => ({}))
      if (!response.ok || !payload.ok || !payload.result) {
        setSubmitError(payload.error || 'Result calculate nahi ho paya. Dobara try karein.')
        return
      }
      const result = payload.result
      setGuestResult(result)
      setScore(Number(result.correct_count || 0))
      if (Array.isArray(result.review)) {
        const reviewById = Object.fromEntries(result.review.map(item => [item.id, item]))
        setQuestions(current => current.map(question => ({ ...question, ...(reviewById[question.id] || {}) })))
      }
      if (isGuest) {
        try {
          const key = 'sb_guest_pyp_history'
          const history = JSON.parse(localStorage.getItem(key) || '[]')
          history.push({ pyp_id: pypId, answers, created_at: new Date().toISOString() })
          localStorage.setItem(key, JSON.stringify(history.slice(-30)))
        } catch {}
      }
      const ua = navigator.userAgent
      const device = /Android/i.test(ua) ? 'Android' : /iPhone|iPad/i.test(ua) ? 'iOS' : /Windows/i.test(ua) ? 'Windows' : /Mac/i.test(ua) ? 'macOS' : /Linux/i.test(ua) ? 'Linux' : 'Unknown'
      void submitPublicEvent('analytics_event', {
        service: 'PYQ', item_title: paper?.exam_name || 'Previous Year Paper',
        action: 'test_complete', page: window.location.pathname, device,
      }).catch(() => {})
      setSubmitted(true)
    } catch (error) {
      console.error('PYP grading request failed:', error)
      setSubmitError('Result calculate nahi ho paya. Internet connection check karke dobara submit karein.')
    } finally {
      submittingRef.current = false
    }
  }

  function getQStatus(q, index) {
    if (answers[q.id] && markedReview[q.id]) return 'review-answered'
    if (markedReview[q.id]) return 'review'
    if (answers[q.id]) return 'answered'
    if (index < currentIndex) return 'skipped'
    return 'unattempted'
  }

  const answeredCount = Object.keys(answers).length
  const markedCount = Object.keys(markedReview).length
  const skippedCount = questions.filter((q, i) => !answers[q.id] && i < currentIndex).length
  const totalMarks = subject ? questions.length : (paper?.total_marks || questions.length)
  const marksPerQ = totalMarks / (questions.length || 1)

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', background: '#F8F9FA' }}>
        <div style={{ textAlign: 'center' }}>
          <NewtonCradle />
          <p style={{ color: '#212529', fontWeight: 600, fontFamily: 'Poppins, sans-serif' }}>Loading paper...</p>
        </div>
      </div>
    )
  }

  if (questions.length === 0) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', background: '#F8F9FA', fontFamily: 'Poppins, sans-serif' }}>
        <div style={{ textAlign: 'center' }}>
          <span style={{ fontSize: '3rem', display: 'block', marginBottom: '1rem' }}></span>
          <h2 style={{ fontWeight: 800, color: '#212529', marginBottom: '0.5rem' }}>{submitError || 'No Questions Available'}</h2>
          <button onClick={() => router.push(backHref)} style={{ background: '#212529', color: 'white', padding: '12px 28px', borderRadius: '12px', fontWeight: 700, border: 'none', cursor: 'pointer', fontFamily: 'Poppins, sans-serif', marginTop: '1rem' }}> Back to PYP</button>
        </div>
      </div>
    )
  }

  if (submitted) {
    const total = questions.length
    const attempted = Object.keys(answers).length
    const correct = Number(guestResult?.correct_count ?? score)
    const wrong = Number(guestResult?.wrong_count || 0)
    const left = Math.max(0, total - attempted)
    const duration = Math.max(0, Math.floor((Date.now() - startedAtRef.current) / 1000))
    const accuracy = attempted ? Math.round((correct / attempted) * 100) : 0
    const correctPercent = total ? Math.round((correct / total) * 100) : 0
    const speed = duration ? (attempted / (duration / 60)).toFixed(1) : '0'
    const cutOffValue = paper?.cut_off?.[selectedCategory]
    function getAnswerText(q, key) {
      if (!key) return 'Not Answered'
      const translated = q.translations?.[language] || {}
      const map = { A: translated.option_a || q.option_a, B: translated.option_b || q.option_b, C: translated.option_c || q.option_c, D: translated.option_d || q.option_d }
      return map[key] || key
    }
    function getCorrectText(q) {
      const translated = q.translations?.[language] || {}
      const map = { A: translated.option_a || q.option_a, B: translated.option_b || q.option_b, C: translated.option_c || q.option_c, D: translated.option_d || q.option_d }
      return map[q.correct_option] || q.correct_option || 'Unavailable'
    }
    const metrics = [
      ['Total Attempted', attempted], ['Correct', correct],
      ['Left', left], ['Wrong', wrong],
      ['Correct %', correctPercent + '%'], ['Accuracy', accuracy + '%'],
      ['Speed', speed + ' Q/min'], ['Total Time', formatTime(duration)],
    ]
    return (
      <div className="sb-assessment-shell sb-assessment-result sb-pyp-assessment sb-pyp-assessment-result" style={{ fontFamily: 'Poppins, sans-serif', background: '#F8F9FA', minHeight: '100vh' }}>
        <header style={{ background: '#212529', minHeight: '56px', padding: '10px 20px', display: 'flex', alignItems: 'center', gap: '12px' }}>
          {(paper?.logo_url || siteSettings.logo_url) && <img src={paper?.logo_url || siteSettings.logo_url} alt="Logo" style={{ width: '36px', height: '36px', borderRadius: '8px', objectFit: 'cover' }} />}
          <span style={{ fontWeight: 900, color: 'white', fontSize: '1.1rem' }}>Student<span style={{ color: '#495057' }}>Brief</span></span>
          {questions.some(q => q.translations?.hi) && <select value={language} onChange={e => setLanguage(e.target.value)} aria-label="Question language" style={{ padding: 7, borderRadius: 7, color: '#212529', background: '#fff' }}><option value="en">English</option><option value="hi">हिन्दी</option></select>}
        </header>
        <main style={{ maxWidth: '900px', margin: '0 auto', padding: '1.5rem 1rem 2rem', width: '100%', boxSizing: 'border-box' }}>
          <div style={{ margin: '0 0 1.15rem', padding: '0.15rem 0' }}>
            <p style={{ margin: '0 0 0.3rem', color: '#6C757D', fontSize: '0.72rem', fontWeight: 800, letterSpacing: '0.09em', textTransform: 'uppercase' }}>PYQ Result</p>
            <h1 style={{ margin: 0, color: '#212529', fontSize: 'clamp(1.25rem, 3.2vw, 1.75rem)', lineHeight: 1.25, fontWeight: 800, overflowWrap: 'anywhere' }}>{paper?.exam_name || 'Previous Year Paper'}{paper?.year ? ' · ' + paper.year : ''}{subject ? ` · ${subject}` : ''}</h1>
          </div>
          <section style={{ background: '#ffffff', border: '1px solid #eee8f3', borderRadius: '14px', padding: '1rem', boxShadow: '0 3px 14px rgba(38,7,95,.06)', marginBottom: '1.25rem' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(112px,1fr))', gap: '0.65rem' }}>
              {metrics.map(([label, value]) => <div key={label} style={{ background: '#f8f6fa', border: '1px solid #eee8f3', borderRadius: '10px', padding: '0.8rem', textAlign: 'center', minWidth: 0 }}><div style={{ fontSize: '1.2rem', lineHeight: 1.3, fontWeight: 800, color: '#30213c', overflowWrap: 'anywhere' }}>{value}</div><div style={{ fontSize: '0.68rem', color: '#6C757D', fontWeight: 700 }}>{label}</div></div>)}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', marginTop: '0.85rem', borderTop: '1px solid #DEE2E6', paddingTop: '0.85rem' }}>
              <label htmlFor="pyq-cutoff" style={{ fontSize: '0.75rem', fontWeight: 700, color: '#495057' }}>Cut-Off Category</label>
              <select id="pyq-cutoff" value={selectedCategory} onChange={e => setSelectedCategory(e.target.value)} style={{ border: '1px solid #cbd5e1', borderRadius: '8px', padding: '7px 10px', background: 'white', color: '#495057' }}>
                {['General','OBC','SC','ST','Women'].map(category => <option key={category} value={category}>{category}</option>)}
              </select>
              <span style={{ fontSize: '0.75rem', color: '#6C757D' }}>Cut-Off: {cutOffValue ?? 'Not provided'}</span>
            </div>
          </section>
          <h2 style={{ fontSize: '1rem', fontWeight: 900, color: '#1e293b', margin: '0 0 0.75rem' }}>Questions &amp; Answers</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
            {questions.map((q, i) => {
              const isCorrect = Boolean(answers[q.id] && answers[q.id] === q.correct_option)
              const yourColor = !answers[q.id] ? '#6C757D' : isCorrect ? '#f97316' : '#dc2626'
              const metadata = [['Category', q.category], ['Exam', q.exam], ['Shift', q.shift], ['Date', q.date], ['Year', q.year]].filter(([,v]) => v !== null && v !== undefined && String(v).trim() !== '')
              return <article key={q.id} style={{ background: 'white', borderRadius: '12px', padding: '1rem', boxShadow: '0 2px 10px rgba(15,23,42,.05)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem' }}>
                  <p style={{ fontSize: '0.88rem', fontWeight: 800, color: '#1e293b', margin: 0, flex: 1 }}>{i + 1}. {q.translations?.[language]?.question || q.question}</p>
                  <span style={{ flexShrink: 0, fontSize: '0.68rem', fontWeight: 800, color: '#6C757D', whiteSpace: 'nowrap' }}>Time Taken: {questionTimes[q.id] || 0}s</span>
                </div>
                {(q.translations?.[language]?.question_image || q.question_image) && <img src={q.translations?.[language]?.question_image || q.question_image} alt="Question" style={{ display: 'block', maxWidth: '100%', maxHeight: '220px', width: 'auto', height: 'auto', objectFit: 'contain', marginTop: '0.6rem' }} />}
                <div style={{ display: 'grid', gap: '0.4rem', marginTop: '0.65rem' }}>{['A','B','C','D'].map(key => { const field = 'option_' + key.toLowerCase(); const translated = q.translations?.[language] || {}; const text = translated[field] || q[field]; const image = translated[field + '_image'] || q[field + '_image']; return <div key={key} style={{ display: 'flex', gap: 8, alignItems: 'center', color: answers[q.id] === key ? yourColor : '#475569', fontSize: '0.78rem' }}><strong>{key}.</strong><span>{text}</span>{image && <img src={image} alt={'Option ' + key} style={{ maxWidth: 220, maxHeight: 120, width: 'auto', height: 'auto', objectFit: 'contain' }} />}</div> })}</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', marginTop: '0.65rem', fontSize: '0.78rem' }}>
                  <div style={{ color: yourColor, fontWeight: 700 }}>Your Answer: {getAnswerText(q, answers[q.id])}</div>
                  <div style={{ color: '#15803d', fontWeight: 700 }}>Correct Answer: {getCorrectText(q)}</div>
                </div>
                {(() => { const source = [q.exam || paper?.exam_name, q.year || paper?.year, q.shift || paper?.shift].filter(Boolean).join(' • '); return source ? <div style={{ display: 'inline-flex', marginTop: '0.6rem', padding: '4px 9px', borderRadius: 999, background: '#E9ECEF', color: '#343A40', fontSize: '0.68rem', fontWeight: 800 }}>{source}</div> : null })()}
                {(q.translations?.[language]?.explanation || q.explanation || q.translations?.[language]?.explanation_image || q.explanation_image) && <details style={{ marginTop: '0.6rem', borderTop: '1px solid #DEE2E6', paddingTop: '0.55rem' }}><summary style={{ cursor: 'pointer', fontSize: '0.75rem', color: '#475569', fontWeight: 700 }}>Explanation</summary><p style={{ fontSize: '0.76rem', lineHeight: 1.55, color: '#475569', marginTop: '0.45rem' }}>{q.translations?.[language]?.explanation || q.explanation}</p>{(q.translations?.[language]?.explanation_image || q.explanation_image) && <img src={q.translations?.[language]?.explanation_image || q.explanation_image} alt="Explanation" style={{ display: 'block', maxWidth: '100%', maxHeight: '240px', width: 'auto', height: 'auto', objectFit: 'contain', marginTop: 8 }} />}</details>}
                {metadata.length > 0 && <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem 0.7rem', marginTop: '0.55rem', fontSize: '0.66rem', color: '#6C757D' }}>{metadata.filter(([label]) => !['Exam','Year','Shift'].includes(label)).map(([label,value]) => <span key={label}><strong>{label}:</strong> {value}</span>)}</div>}
              </article>
            })}
          </div>
          <button onClick={() => router.push('/dashboard/pyp')} style={{ width: '100%', marginTop: '1rem', background: '#212529', color: 'white', padding: '13px', borderRadius: '10px', fontWeight: 800, border: 'none', cursor: 'pointer' }}>Back to PYP</button>
        </main>
      </div>
    )
  }

  const currentQuestion = questions[currentIndex]
  const currentTranslation = currentQuestion?.translations?.[language] || {}

  return (
    <div className="sb-assessment-shell sb-assessment-active sb-pyp-assessment sb-pyp-assessment-active" style={{ fontFamily: 'Poppins, sans-serif', background: '#F8F9FA', minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      {/* TOP HEADER */}
      <div style={{ background: 'linear-gradient(135deg, #212529, #343A40)', padding: '0 16px', height: '52px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', boxShadow: '0 2px 8px rgba(0,0,0,0.2)', position: 'sticky', top: 0, zIndex: 100 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {siteSettings.logo_url
            ? <img src={siteSettings.logo_url} alt="Logo" style={{ width: '32px', height: '32px', borderRadius: '8px', border: '2px solid rgba(255,255,255,0.3)' }} />
            : <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: '#495057', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 900, color: 'white', fontSize: '0.8rem' }}>SB</div>
          }
        </div>
        <div style={{ textAlign: 'center', flex: 1, padding: '0 12px' }}>
          <p style={{ color: 'white', fontWeight: 800, fontSize: '0.82rem', lineHeight: 1.2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{[paper?.exam_name, paper?.year, paper?.shift].filter(Boolean).join(' • ')}</p>
          <p style={{ color: 'rgba(191,219,254,0.8)', fontSize: '0.62rem' }}>PYQ Practice · Q {currentIndex + 1}/{questions.length}</p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {questions.some(q => q.translations?.hi) && <select value={language} onChange={e => setLanguage(e.target.value)} aria-label="Question language" style={{ padding: '6px 8px', borderRadius: '7px', color: '#212529', background: '#fff', maxWidth: 112 }}><option value="en">English</option><option value="hi">हिन्दी</option></select>}
          <div style={{ background: timeLeft < 300 ? '#ef4444' : timeLeft < 600 ? '#495057' : 'rgba(255,255,255,0.15)', color: 'white', padding: '5px 12px', borderRadius: '8px', fontWeight: 800, fontSize: '0.85rem', border: '1px solid rgba(255,255,255,0.2)', minWidth: '70px', textAlign: 'center' }}>
             {formatTime(timeLeft)}
          </div>
          <button onClick={() => setShowSidebar(!showSidebar)} className="mobile-menu-btn-pyp" style={{ background: 'rgba(255,255,255,0.15)', border: '1px solid rgba(255,255,255,0.2)', color: 'white', width: '34px', height: '34px', borderRadius: '8px', cursor: 'pointer', fontSize: '1rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>☰</button>
        </div>
      </div>

      <div style={{ display: 'flex', flex: 1, position: 'relative' }}>
        {/* SIDEBAR */}
        <style>{`
          @media (min-width: 768px) {
            .desktop-sidebar-pyp { display: block !important; }
            .mobile-menu-btn-pyp { display: none !important; }
            .mobile-overlay-pyp { display: none !important; }
          }
          @media (max-width: 767px) {
            .desktop-sidebar-pyp {
              position: fixed !important;
              top: 52px !important;
              left: 0 !important;
              bottom: 0 !important;
              z-index: 99 !important;
            }
          }
        `}</style>
        <div className="desktop-sidebar-pyp" style={{ width: '260px', minWidth: '260px', background: 'white', boxShadow: '2px 0 8px rgba(0,0,0,0.1)', overflowY: 'auto', position: 'sticky', top: '52px', height: 'calc(100vh - 52px)', display: showSidebar ? 'block' : 'none' }}>
          <div style={{ padding: '16px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '6px', marginBottom: '16px' }}>
              <div style={{ background: '#dcfce7', borderRadius: '8px', padding: '8px', textAlign: 'center' }}>
                <div style={{ fontSize: '1.1rem', fontWeight: 900, color: '#16a34a' }}>{answeredCount}</div>
                <p style={{ fontSize: '0.55rem', color: '#166534', fontWeight: 600 }}>Answered</p>
              </div>
              <div style={{ background: '#fee2e2', borderRadius: '8px', padding: '8px', textAlign: 'center' }}>
                <div style={{ fontSize: '1.1rem', fontWeight: 900, color: '#dc2626' }}>{questions.length - answeredCount}</div>
                <p style={{ fontSize: '0.55rem', color: '#991b1b', fontWeight: 600 }}>Not Answered</p>
              </div>
              <div style={{ background: '#fef3c7', borderRadius: '8px', padding: '8px', textAlign: 'center' }}>
                <div style={{ fontSize: '1.1rem', fontWeight: 900, color: '#d97706' }}>{skippedCount}</div>
                <p style={{ fontSize: '0.55rem', color: '#92400e', fontWeight: 600 }}>Skipped</p>
              </div>
              <div style={{ background: '#ede9fe', borderRadius: '8px', padding: '8px', textAlign: 'center' }}>
                <div style={{ fontSize: '1.1rem', fontWeight: 900, color: '#7c3aed' }}>{markedCount}</div>
                <p style={{ fontSize: '0.55rem', color: '#5b21b6', fontWeight: 600 }}>Marked</p>
              </div>
            </div>

            <p style={{ fontSize: '0.68rem', fontWeight: 700, color: '#212529', marginBottom: '8px' }}>Questions</p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
              {questions.map((q, index) => {
                const status = getQStatus(q, index)
                const colors = { 'answered': { bg: '#22c55e', color: 'white' }, 'review': { bg: '#7c3aed', color: 'white' }, 'review-answered': { bg: '#7c3aed', color: 'white' }, 'skipped': { bg: '#ef4444', color: 'white' }, 'unattempted': { bg: '#F8F9FA', color: '#6C757D' } }
                const c = colors[status]
                return (
                  <button key={q.id} onClick={() => { goToQuestion(index); setShowSidebar(false) }} style={{ width: '32px', height: '32px', borderRadius: '6px', border: index === currentIndex ? '2px solid #212529' : 'none', cursor: 'pointer', fontWeight: 700, fontSize: '0.72rem', background: c.bg, color: c.color, fontFamily: 'Poppins, sans-serif' }}>
                    {index + 1}
                  </button>
                )
              })}
            </div>

            <button onClick={handleSubmit} style={{ width: '100%', marginTop: '16px', padding: '10px', background: 'linear-gradient(135deg, #ef4444, #dc2626)', color: 'white', border: 'none', borderRadius: '10px', fontWeight: 700, cursor: 'pointer', fontFamily: 'Poppins, sans-serif', fontSize: '0.82rem' }}>
              Submit Test
            </button>
          </div>
        </div>

        {showSidebar && <div onClick={() => setShowSidebar(false)} className="mobile-overlay-pyp" style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.3)', zIndex: 98, top: '52px' }} />}

        {/* MAIN QUESTION AREA */}
        <div className="sb-question-stage" style={{ flex: 1, padding: '16px', maxWidth: '800px', margin: '0 auto', width: '100%', position: 'relative' }}>
          {/* Watermark */}
          <div style={{ position: 'fixed', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', zIndex: 0, opacity: 0.04, pointerEvents: 'none', userSelect: 'none' }}>
            {(paper?.logo_url || siteSettings.logo_url)
              ? <img src={paper?.logo_url || siteSettings.logo_url} alt="" style={{ width: '280px', height: '280px', objectFit: 'contain' }} />
              : <div style={{ fontSize: '5rem', fontWeight: 900, color: '#212529', whiteSpace: 'nowrap' }}>StudentBrief</div>
            }
          </div>

          {submitError && <div role="alert" style={{ background: '#fff7ed', color: '#9a3412', border: '1px solid #fed7aa', borderRadius: 10, padding: 12, marginBottom: 12, fontSize: 13 }}>{submitError}</div>}
          {currentQuestion && (
            <div style={{ position: 'relative', zIndex: 1 }}>
              <div style={{ background: 'white', borderRadius: '14px', padding: '1.25rem', boxShadow: '0 4px 20px rgba(0,0,0,0.06)', marginBottom: '12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                  <span style={{ background: '#E9ECEF', color: '#343A40', padding: '3px 10px', borderRadius: '6px', fontSize: '0.72rem', fontWeight: 700 }}>Q. {currentIndex + 1}</span>
                  {markedReview[currentQuestion.id] && <span style={{ background: '#ede9fe', color: '#7c3aed', padding: '3px 10px', borderRadius: '6px', fontSize: '0.65rem', fontWeight: 700 }}> Marked</span>}
                </div>
                <h2 style={{ fontWeight: 700, color: '#1e293b', fontSize: '0.95rem', lineHeight: 1.6, marginBottom: '12px' }}>{currentTranslation.question || currentQuestion.question}</h2>
                {(() => { const source = [currentQuestion.exam || paper?.exam_name, currentQuestion.year || paper?.year, currentQuestion.shift || paper?.shift].filter(Boolean).join(' • '); return source ? <div style={{ display: 'inline-flex', marginBottom: 10, padding: '4px 9px', borderRadius: 999, background: '#E9ECEF', color: '#343A40', fontSize: '0.68rem', fontWeight: 800 }}>{source}</div> : null })()}
                {(currentTranslation.question_image || currentQuestion.question_image) && (
                    <div style={{ background: '#F8F9FA', borderRadius: '10px', padding: '12px', marginBottom: '14px', display: 'flex', justifyContent: 'center', border: '1px solid #DEE2E6' }}>
                      <img src={currentTranslation.question_image || currentQuestion.question_image} alt="Question" style={{ display: 'block', maxWidth: '100%', maxHeight: '220px', width: 'auto', height: 'auto', objectFit: 'contain' }} />
                    </div>
                  )}

                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {currentQuestion.options.map((option) => { const field = 'option_' + option.key.toLowerCase(); const value = currentTranslation[field] || option.value; const image = currentTranslation[field + '_image'] || option.img; return (
                    <button key={option.key} onClick={() => handleAnswer(currentQuestion.id, option.key)} style={{ textAlign: 'left', padding: '12px 14px', borderRadius: '10px', border: `2px solid ${answers[currentQuestion.id] === option.key ? '#212529' : '#DEE2E6'}`, background: answers[currentQuestion.id] === option.key ? '#E9ECEF' : 'white', color: answers[currentQuestion.id] === option.key ? '#343A40' : '#374151', fontWeight: 600, fontSize: '0.85rem', cursor: 'pointer', fontFamily: 'Poppins, sans-serif', display: 'flex', alignItems: 'center', gap: '10px', transition: 'all 0.15s' }}>
                      <span style={{ width: '26px', height: '26px', borderRadius: '50%', background: answers[currentQuestion.id] === option.key ? '#212529' : '#F8F9FA', color: answers[currentQuestion.id] === option.key ? 'white' : '#6C757D', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '0.75rem', flexShrink: 0 }}>{option.key}</span>
                      <span style={{ flex: 1 }}>{value}</span>
                      {image && <img src={image} alt={option.key} style={{ maxWidth: '55%', maxHeight: '120px', width: 'auto', height: 'auto', objectFit: 'contain', borderRadius: '4px' }} />}
                    </button>
                  )})}
                </div>
              </div>

              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button onClick={() => goToQuestion(prev => Math.max(0, prev - 1))} disabled={currentIndex === 0} style={{ flex: 1, minWidth: '80px', padding: '10px', background: 'white', color: '#212529', border: '2px solid #212529', borderRadius: '10px', fontWeight: 700, cursor: currentIndex === 0 ? 'not-allowed' : 'pointer', fontFamily: 'Poppins, sans-serif', fontSize: '0.8rem', opacity: currentIndex === 0 ? 0.4 : 1 }}>
                   Previous
                </button>
                <button onClick={handleMarkReview} style={{ flex: 1, minWidth: '120px', padding: '10px', background: markedReview[currentQuestion.id] ? '#7c3aed' : 'white', color: markedReview[currentQuestion.id] ? 'white' : '#7c3aed', border: '2px solid #7c3aed', borderRadius: '10px', fontWeight: 700, cursor: 'pointer', fontFamily: 'Poppins, sans-serif', fontSize: '0.8rem' }}>
                   {markedReview[currentQuestion.id] ? 'Unmark' : 'Mark Review'}
                </button>
                {currentIndex === questions.length - 1 ? (
                  <button onClick={handleSubmit} style={{ flex: 1, minWidth: '100px', padding: '10px', background: 'linear-gradient(135deg, #495057, #6C757D)', color: 'white', border: 'none', borderRadius: '10px', fontWeight: 700, cursor: 'pointer', fontFamily: 'Poppins, sans-serif', fontSize: '0.8rem' }}>
                    Submit ✓
                  </button>
                ) : (
                  <button onClick={() => goToQuestion(prev => Math.min(questions.length - 1, prev + 1))} style={{ flex: 1, minWidth: '100px', padding: '10px', background: 'linear-gradient(135deg, #212529, #343A40)', color: 'white', border: 'none', borderRadius: '10px', fontWeight: 700, cursor: 'pointer', fontFamily: 'Poppins, sans-serif', fontSize: '0.8rem' }}>
                    Save & Next 
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
      <StudentFloatingDock />
    </div>
  )
}
