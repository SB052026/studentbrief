'use client'

import NewtonCradle from '@/components/ui/NewtonCradle'
import StudentFloatingDock from '@/components/layout/StudentFloatingDock'

import { useEffect, useRef, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { shuffleArray, formatTime } from '@/lib/utils'
import { useRouter } from 'next/navigation'

export default function MockTestExamPage({ params, searchParams }) {
  const [testId, setTestId] = useState(null)
  const [examSlug, setExamSlug] = useState(null)
  const [test, setTest] = useState(null)
  const [language, setLanguage] = useState('en')
  const [questions, setQuestions] = useState([])
  const [currentIndex, setCurrentIndex] = useState(0)
  const [answers, setAnswers] = useState({})
  const [markedReview, setMarkedReview] = useState({})
  const [timeLeft, setTimeLeft] = useState(0)
  const [submitted, setSubmitted] = useState(false)
  const [attemptId, setAttemptId] = useState(null)
  const [isGuest, setIsGuest] = useState(false)
  const startedAtRef = useRef(Date.now())
  const questionStartedAtRef = useRef(Date.now())
  const [attemptResult, setAttemptResult] = useState(null)
  const [submitError, setSubmitError] = useState('')
  const submittingRef = useRef(false)
  const [score, setScore] = useState(0)
  const [selectedCategory, setSelectedCategory] = useState('General')
  const [testData, setTestData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [siteSettings, setSiteSettings] = useState({ logo_url: '' })
  const [showSidebar, setShowSidebar] = useState(false)
  const questionTimesRef = useRef({})
  const [questionTimes, setQuestionTimes] = useState({})
  const router = useRouter()

  useEffect(() => {
    let active = true
    async function loadParams() {
      try {
        const [resolvedParams, resolvedSearchParams] = await Promise.all([params, searchParams || Promise.resolve({})])
        if (!active) return
        setTestId(resolvedParams.id)
        setExamSlug(resolvedSearchParams.exam || null)
      } catch (error) {
        console.error('Mock test route parameters failed:', error)
        if (active) {
          setSubmitError('Test route load नहीं हो पाया। कृपया दोबारा खोलें।')
          setLoading(false)
        }
      }
    }
    loadParams()
    return () => { active = false }
  }, [params, searchParams])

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
    if (!testId) return
    let active = true
    async function fetchTest() {
      let loadStage = 'Supabase client setup'
      try {
        const supabase = createClient()
        loadStage = 'mock test lookup'
        let testQuery = supabase.from('mock_tests').select('*').eq('id', testId).eq('is_published', true)
        if (examSlug) testQuery = testQuery.eq('exam_slug', examSlug)
        const { data: testInfo, error: testError } = await testQuery.single()
        if (!active) return
        if (testError || !testInfo) {
          console.error('Mock test lookup failed:', { code: testError?.code, message: testError?.message, details: testError?.details })
          setSubmitError(testError ? `Mock test lookup failed (${testError.code || 'query error'}).` : 'Mock test इस exam के लिए उपलब्ध नहीं है।')
          return
        }

        loadStage = 'test configuration lookup'
        let testDataQuery = supabase.from('mock_tests').select('negative_marking, cut_off, total_marks').eq('id', testId)
        if (examSlug) testDataQuery = testDataQuery.eq('exam_slug', examSlug)
        const { data: td, error: testDataError } = await testDataQuery.single()
        if (!active) return
        if (testDataError) throw testDataError
        setTestData(td)

        loadStage = 'authentication session lookup'
        const { data: authData, error: authError } = await supabase.auth.getUser()
        if (!active) return
        let user = authData?.user || null
        if (authError) {
          console.warn('Mock test auth lookup failed; continuing with guest access.', {
            code: authError.code || null,
            status: authError.status || null,
          })
          user = null
          try {
            await supabase.auth.signOut({ scope: 'local' })
          } catch {}
          if (!active) return
        }

        loadStage = 'question bank view read'
        let questionsQuery = supabase.from('guest_mock_questions').select('*').eq('mock_test_id', testId)
        if (testInfo.mode === 'subject' && testInfo.subject_ids?.length === 1) {
          questionsQuery = questionsQuery.eq('subject_id', testInfo.subject_ids[0])
        } else if (testInfo.mode === 'topic' && testInfo.topic_ids?.length) {
          questionsQuery = questionsQuery.in('topic_id', testInfo.topic_ids)
        } else if (testInfo.mode === 'full' && testInfo.subject_ids?.length) {
          questionsQuery = questionsQuery.in('subject_id', testInfo.subject_ids)
        }
        const { data: questionsData, error: questionsError } = await questionsQuery
        if (!active) return
        if (questionsError) throw questionsError

        if (user) {
          loadStage = 'attempt tracking insert'
          const { data: attempt, error: attemptError } = await supabase
            .from('mock_test_attempts')
            .insert({ user_id: user.id, test_id: testId })
            .select('id')
            .single()
          if (!active) return
          if (attemptError || !attempt?.id) {
            console.error('Mock test attempt start failed:', attemptError?.message)
            setSubmitError('Test tracking शुरू नहीं हो सकी। कृपया दोबारा कोशिश करें।')
            return
          }
          setAttemptId(attempt.id)
        } else {
          setIsGuest(true)
          startedAtRef.current = Date.now()
        }

        loadStage = 'question preparation'
        const shuffled = shuffleArray(questionsData || []).map(q => ({
          ...q,
          options: shuffleArray([
            { key: 'A', value: q.option_a, img: q.option_a_image },
            { key: 'B', value: q.option_b, img: q.option_b_image },
            { key: 'C', value: q.option_c, img: q.option_c_image },
            { key: 'D', value: q.option_d, img: q.option_d_image },
          ])
        }))
        setTestData(td)
        setTest(testInfo)
        setLanguage(testInfo.languages?.includes('en') ? 'en' : 'hi')
        setTimeLeft(testInfo.duration_minutes * 60)
        startedAtRef.current = Date.now()
        questionStartedAtRef.current = Date.now()
        questionTimesRef.current = {}
        setQuestionTimes({})
        setQuestions(shuffled)
      } catch (error) {
        console.error('Mock test dashboard load failed:', { stage: loadStage, code: error?.code, status: error?.status, message: error?.message, details: error?.details, hint: error?.hint })
        if (active) setSubmitError(`Mock dashboard में ${loadStage} के दौरान error आया (${error?.code || error?.status || 'unknown'}).`)
      } finally {
        if (active) setLoading(false)
      }
    }
    fetchTest()
    return () => { active = false }
  }, [testId, examSlug])

  useEffect(() => {
    if (submitted || timeLeft <= 0 || loading) return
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
    const supabase = createClient()

    if (isGuest) {
      let guestResult
      try {
        const response = await fetch('/api/guest-practice/grade', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          cache: 'no-store',
          body: JSON.stringify({ kind: 'mock', testId, answers }),
        })
        const payload = await response.json().catch(() => ({}))
        if (!response.ok || !payload.ok || !payload.result) {
          setSubmitError(payload.error || 'Result calculate नहीं हो पाया। कृपया बाद में दोबारा कोशिश करें।')
          submittingRef.current = false
          return
        }
        guestResult = payload.result
        if (Array.isArray(guestResult.review)) {
          const reviewById = Object.fromEntries(guestResult.review.map(item => [item.id, item]))
          setQuestions(current => current.map(question => ({ ...question, ...(reviewById[question.id] || {}) })))
        }
      } catch (error) {
        console.error('Guest mock test grading request failed:', error)
        setSubmitError('Result calculate नहीं हो पाया। Internet connection जाँचें और दोबारा Submit करें।')
        submittingRef.current = false
        return
      }
      const result = {
        correct_count: guestResult.correct_count,
        wrong_count: guestResult.wrong_count,
        skipped_count: guestResult.skipped_count,
        total_questions: guestResult.total_questions,
        marks_obtained: guestResult.marks_obtained,
        max_marks: guestResult.max_marks,
        accuracy: guestResult.accuracy,
        duration_seconds: Math.max(0, Math.floor((Date.now() - startedAtRef.current) / 1000)),
      }
      setAttemptResult(result)
      setScore(Number(result.correct_count || 0))
      try {
        const key = 'sb_guest_mock_attempts'
        const pending = JSON.parse(localStorage.getItem(key) || '[]')
        pending.push({ test_id: testId, answers, duration_seconds: result.duration_seconds, attemptId: null, created_at: new Date().toISOString() })
        localStorage.setItem(key, JSON.stringify(pending.slice(-30)))
      } catch (storageError) {
        console.warn('Guest attempt could not be saved locally:', storageError)
      }
      setSubmitted(true)
      submittingRef.current = false
      return
    }

    if (!attemptId) {
      setSubmitError('Test attempt record नहीं मिला। कृपया page refresh करके दोबारा कोशिश करें।')
      submittingRef.current = false
      return
    }
    const { data: savedAttempt, error: saveError } = await supabase
      .from('mock_test_attempts')
      .update({ answers, status: 'submitted' })
      .eq('id', attemptId)
      .eq('status', 'in_progress')
      .select('id,correct_count,wrong_count,skipped_count,total_questions,marks_obtained,max_marks,accuracy,duration_seconds,submitted_at')
      .single()
    if (saveError || !savedAttempt) {
      console.error('Mock test submission failed:', saveError?.message)
      setSubmitError('Result save नहीं हो पाया। Internet connection जाँचकर Submit दोबारा करें।')
      submittingRef.current = false
      return
    }
    setAttemptResult(savedAttempt)
    setScore(Number(savedAttempt.correct_count || 0))
    try {
      const reviewResponse = await fetch('/api/practice/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        body: JSON.stringify({ attemptId }),
      })
      const reviewPayload = await reviewResponse.json().catch(() => ({}))
      if (reviewResponse.ok && Array.isArray(reviewPayload.review)) {
        const reviewById = Object.fromEntries(reviewPayload.review.map(item => [item.id, item]))
        setQuestions(current => current.map(question => ({ ...question, ...(reviewById[question.id] || {}) })))
      } else {
        console.warn('Mock answer review unavailable:', reviewPayload.error || reviewResponse.status)
      }
    } catch (reviewError) {
      console.warn('Mock answer review request failed:', reviewError)
    }
    setSubmitted(true)
    submittingRef.current = false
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

  if (!loading && !test) {
    return <div className="page-wrapper"><main className="sb-page-container"><h1>{submitError || 'Mock test not available for this exam.'}</h1></main></div>
  }

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', background: '#F8F9FA' }}>
        <div style={{ textAlign: 'center' }}>
          <NewtonCradle />
          <p style={{ color: '#212529', fontWeight: 600, fontFamily: 'Poppins, sans-serif' }}>Loading exam...</p>
        </div>
      </div>
    )
  }

  if (submitted) {
    const total = questions.length
    const attempted = Object.keys(answers).length
    const correct = Number(attemptResult?.correct_count || 0)
    const wrong = Number(attemptResult?.wrong_count || 0)
    const left = Math.max(0, total - attempted)
    const duration = Number(attemptResult?.duration_seconds || Math.floor((Date.now() - startedAtRef.current) / 1000))
    const accuracy = attempted ? Math.round((correct / attempted) * 100) : 0
    const correctPercent = total ? Math.round((correct / total) * 100) : 0
    const speed = duration ? (attempted / (duration / 60)).toFixed(1) : '0'
    const cutOffValue = testData?.cut_off?.[selectedCategory]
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
      <div className="sb-assessment-shell sb-assessment-result sb-mock-assessment" style={{ fontFamily: 'Poppins, sans-serif', background: '#F8F9FA', minHeight: '100vh' }}>
        <header style={{ background: '#212529', minHeight: '56px', padding: '10px 20px', display: 'flex', alignItems: 'center', gap: '12px' }}>
          {(siteSettings.logo_url) && <img src={siteSettings.logo_url} alt="Logo" style={{ width: '36px', height: '36px', borderRadius: '8px', objectFit: 'cover' }} />}
          <span style={{ fontWeight: 900, color: 'white', fontSize: '1.1rem' }}>Student<span style={{ color: '#495057' }}>Brief</span></span>
        </header>
        <main style={{ maxWidth: '900px', margin: '0 auto', padding: '1.5rem 1rem 2rem', width: '100%', boxSizing: 'border-box' }}>
          <div style={{ margin: '0 0 1.15rem', padding: '0.15rem 0' }}>
            <p style={{ margin: '0 0 0.3rem', color: '#6C757D', fontSize: '0.72rem', fontWeight: 800, letterSpacing: '0.09em', textTransform: 'uppercase' }}>Mock Test Result</p>
            <h1 style={{ margin: 0, color: '#212529', fontSize: 'clamp(1.25rem, 3.2vw, 1.75rem)', lineHeight: 1.25, fontWeight: 800, overflowWrap: 'anywhere' }}>{test?.title || 'Mock Test'}</h1>
          </div>
          <section style={{ background: '#ffffff', border: '1px solid #eee8f3', borderRadius: '14px', padding: '1rem', boxShadow: '0 3px 14px rgba(38,7,95,.06)', marginBottom: '1.25rem' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(112px,1fr))', gap: '0.65rem' }}>
              {metrics.map(([label, value]) => <div key={label} style={{ background: '#f8f6fa', border: '1px solid #eee8f3', borderRadius: '10px', padding: '0.8rem', textAlign: 'center', minWidth: 0 }}><div style={{ fontSize: '1.2rem', lineHeight: 1.3, fontWeight: 800, color: '#30213c', overflowWrap: 'anywhere' }}>{value}</div><div style={{ fontSize: '0.68rem', color: '#6C757D', fontWeight: 700 }}>{label}</div></div>)}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', marginTop: '0.85rem', borderTop: '1px solid #DEE2E6', paddingTop: '0.85rem' }}>
              <label htmlFor="mock-cutoff" style={{ fontSize: '0.75rem', fontWeight: 700, color: '#495057' }}>Cut-Off Category</label>
              <select id="mock-cutoff" value={selectedCategory} onChange={e => setSelectedCategory(e.target.value)} style={{ border: '1px solid #cbd5e1', borderRadius: '8px', padding: '7px 10px', background: 'white', color: '#495057' }}>
                {['General','OBC','SC','ST','Women'].map(category => <option key={category} value={category}>{category}</option>)}
              </select>
              <span style={{ fontSize: '0.75rem', color: '#6C757D' }}>Cut-Off: {cutOffValue ?? 'Not provided'}</span>
            </div>
          </section>
          <h2 style={{ fontSize: '1rem', fontWeight: 900, color: '#1e293b', margin: '0 0 0.75rem' }}>Questions &amp; Answers</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
            {questions.map((q, i) => {
              const isCorrect = Boolean(answers[q.id] && answers[q.id] === q.correct_option)
              const reviewTranslation = q.translations?.[language] || {}
              const yourColor = !answers[q.id] ? '#6C757D' : isCorrect ? '#f97316' : '#dc2626'
              
              return <article key={q.id} style={{ background: 'white', borderRadius: '12px', padding: '1rem', boxShadow: '0 2px 10px rgba(15,23,42,.05)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem' }}>
                  <p style={{ fontSize: '0.88rem', fontWeight: 800, color: '#1e293b', margin: 0, flex: 1 }}>{i + 1}. {q.translations?.[language]?.question || q.question}</p>
                  <span style={{ flexShrink: 0, fontSize: '0.68rem', fontWeight: 800, color: '#6C757D', whiteSpace: 'nowrap' }}>Time Taken: {questionTimes[q.id] || 0}s</span>
                </div>
                {(q.translations?.[language]?.question_image || q.question_image) && <img src={q.translations?.[language]?.question_image || q.question_image} alt="Question" style={{ display: 'block', maxWidth: '100%', maxHeight: '220px', width: 'auto', height: 'auto', objectFit: 'contain', marginTop: '0.6rem' }} />}
                <div style={{ display: 'grid', gap: 5, marginTop: 10 }}>{(q.options || []).map(option => { const image = reviewTranslation['option_' + option.key.toLowerCase() + '_image'] || option.img; return <div key={option.key} style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 12, color: q.correct_option === option.key ? '#15803d' : '#475569' }}><strong>{option.key}.</strong><span>{reviewTranslation['option_' + option.key.toLowerCase()] || option.value}</span>{image && <img src={image} alt={'Option '+option.key} style={{ maxWidth: 220, maxHeight: 120, width: 'auto', height: 'auto', objectFit: 'contain' }}/>}</div>})}</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', marginTop: '0.65rem', fontSize: '0.78rem' }}>
                  <div style={{ color: yourColor, fontWeight: 700 }}>Your Answer: {getAnswerText(q, answers[q.id])}</div>
                  <div style={{ color: '#15803d', fontWeight: 700 }}>Correct Answer: {getCorrectText(q)}</div>
                </div>
                
                {(q.translations?.[language]?.explanation || q.explanation || q.explanation_image) && <details style={{ marginTop: '0.6rem', borderTop: '1px solid #DEE2E6', paddingTop: '0.55rem' }}><summary style={{ cursor: 'pointer', fontSize: '0.75rem', color: '#475569', fontWeight: 700 }}>Explanation</summary>{(q.translations?.[language]?.explanation || q.explanation) && <p style={{ fontSize: '0.76rem', lineHeight: 1.55, color: '#475569', marginTop: '0.45rem' }}>{q.translations?.[language]?.explanation || q.explanation}</p>}{(q.translations?.[language]?.explanation_image || q.explanation_image) && <img src={q.translations?.[language]?.explanation_image || q.explanation_image} alt="Explanation" style={{ display: 'block', maxWidth: '100%', maxHeight: '240px', width: 'auto', height: 'auto', objectFit: 'contain', marginTop: 8 }}/>}</details>}
              </article>
            })}
          </div>
          <button onClick={() => router.push('/mock-test')} style={{ width: '100%', marginTop: '1rem', background: '#212529', color: 'white', padding: '13px', borderRadius: '10px', fontWeight: 800, border: 'none', cursor: 'pointer' }}>Back to Mock Tests</button>
        </main>
      </div>
    )
  }

  const currentQuestion = questions[currentIndex]
  const currentTranslation = currentQuestion?.translations?.[language] || {}
  const localizedOptions = currentQuestion?.options?.map(option => ({ ...option, value: currentTranslation['option_' + option.key.toLowerCase()] || option.value, img: currentTranslation['option_' + option.key.toLowerCase() + '_image'] || option.img })) || []

  return (
    <div className="sb-assessment-shell sb-assessment-active sb-mock-assessment" style={{ fontFamily: 'Poppins, sans-serif', background: '#F8F9FA', minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>

      {/* TOP HEADER */}
      <div style={{ background: 'linear-gradient(135deg, #212529, #343A40)', padding: '0 16px', height: '52px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', boxShadow: '0 2px 8px rgba(0,0,0,0.2)', position: 'sticky', top: 0, zIndex: 100 }}>
        {/* Left - Logo */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {siteSettings.logo_url
            ? <img src={siteSettings.logo_url} alt="Logo" style={{ width: '32px', height: '32px', borderRadius: '8px', border: '2px solid rgba(255,255,255,0.3)' }} />
            : <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: '#495057', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 900, color: 'white', fontSize: '0.8rem' }}>SB</div>
          }
          <span style={{ fontWeight: 900, color: 'white', fontSize: '0.9rem', display: 'none' }} className="desktop-only">Student<span style={{ color: '#495057' }}>Brief</span></span>
        </div>

        {/* Center - Exam Title */}
        <div style={{ textAlign: 'center', flex: 1, padding: '0 12px' }}>
          <p style={{ color: 'white', fontWeight: 800, fontSize: '0.82rem', lineHeight: 1.2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{test?.title}</p>
          <p style={{ color: 'rgba(191,219,254,0.8)', fontSize: '0.62rem' }}>Q {currentIndex + 1}/{questions.length}</p>
        </div>

        {/* Right - Timer + Menu */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {test?.languages?.length > 1 && <select aria-label="Question language" value={language} onChange={e => setLanguage(e.target.value)} style={{ background: 'white', color: '#212529', border: 0, borderRadius: 7, padding: '6px 7px', fontSize: 11, fontWeight: 800 }}><option value="en">English</option><option value="hi">हिन्दी</option></select>}
          <div style={{ background: timeLeft < 300 ? '#ef4444' : timeLeft < 600 ? '#495057' : 'rgba(255,255,255,0.15)', color: 'white', padding: '5px 12px', borderRadius: '8px', fontWeight: 800, fontSize: '0.85rem', border: '1px solid rgba(255,255,255,0.2)', minWidth: '70px', textAlign: 'center' }}>
             {formatTime(timeLeft)}
          </div>
          <button onClick={() => setShowSidebar(!showSidebar)} className="mobile-menu-btn" style={{ background: 'rgba(255,255,255,0.15)', border: '1px solid rgba(255,255,255,0.2)', color: 'white', width: '34px', height: '34px', borderRadius: '8px', cursor: 'pointer', fontSize: '1rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>☰</button>
        </div>
      </div>

      {/* MAIN LAYOUT */}
      <div style={{ display: 'flex', flex: 1, position: 'relative' }}>

        {/* SIDEBAR - Desktop always visible, Mobile toggle */}
        <div style={{
          width: '260px',
          minWidth: '260px',
          background: 'white',
          boxShadow: '2px 0 8px rgba(0,0,0,0.1)',
          overflowY: 'auto',
          position: 'sticky',
          top: '52px',
          height: 'calc(100vh - 52px)',
          display: showSidebar ? 'block' : 'none',
        }} className="desktop-sidebar">
        <style>{`
          @media (min-width: 768px) {
            .desktop-sidebar { display: block !important; }
            .mobile-menu-btn { display: none !important; }
            .mobile-overlay { display: none !important; }
          }
          @media (max-width: 767px) {
            .desktop-sidebar { 
              display: ${showSidebar ? 'block' : 'none'} !important;
              position: fixed !important;
              top: 52px !important;
              left: 0 !important;
              bottom: 0 !important;
              z-index: 99 !important;
            }
          }
        `}</style>
          <div style={{ padding: '16px' }}>
            {/* Stats */}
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

            {/* Legend */}
            <div style={{ marginBottom: '12px', display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {[
                { color: '#22c55e', label: 'Answered' },
                { color: '#ef4444', label: 'Skipped' },
                { color: '#7c3aed', label: 'Marked' },
                { color: '#DEE2E6', label: 'Not Visited' },
              ].map(({ color, label }) => (
                <div key={label} style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <div style={{ width: '10px', height: '10px', borderRadius: '2px', background: color }}></div>
                  <span style={{ fontSize: '0.55rem', color: '#6C757D' }}>{label}</span>
                </div>
              ))}
            </div>

            {/* Question Numbers */}
            <p style={{ fontSize: '0.68rem', fontWeight: 700, color: '#212529', marginBottom: '8px' }}>Questions</p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
              {questions.map((q, index) => {
                const status = getQStatus(q, index)
                const colors = {
                  'answered': { bg: '#22c55e', color: 'white' },
                  'review': { bg: '#7c3aed', color: 'white' },
                  'review-answered': { bg: '#7c3aed', color: 'white' },
                  'skipped': { bg: '#ef4444', color: 'white' },
                  'unattempted': { bg: '#F8F9FA', color: '#6C757D' },
                }
                const c = colors[status]
                return (
                  <button key={q.id} onClick={() => { goToQuestion(index); setShowSidebar(false) }} style={{ width: '32px', height: '32px', borderRadius: '6px', border: index === currentIndex ? '2px solid #212529' : 'none', cursor: 'pointer', fontWeight: 700, fontSize: '0.72rem', background: c.bg, color: c.color, fontFamily: 'Poppins, sans-serif' }}>
                    {index + 1}
                  </button>
                )
              })}
            </div>

            {/* Submit Button */}
            <button onClick={handleSubmit} style={{ width: '100%', marginTop: '16px', padding: '10px', background: 'linear-gradient(135deg, #ef4444, #dc2626)', color: 'white', border: 'none', borderRadius: '10px', fontWeight: 700, cursor: 'pointer', fontFamily: 'Poppins, sans-serif', fontSize: '0.82rem' }}>
              Submit Test
            </button>
          </div>
        </div>

        {/* Overlay for sidebar */}
        {showSidebar && <div onClick={() => setShowSidebar(false)} className="mobile-overlay" style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.3)', zIndex: 98, top: '52px' }} />}

        {/* MAIN QUESTION AREA */}
        <div className="sb-question-stage" style={{ flex: 1, padding: '16px', maxWidth: '800px', margin: '0 auto', width: '100%', position: 'relative' }}>

          {/* Watermark */}
          <div style={{ position: 'fixed', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', zIndex: 0, opacity: 0.04, pointerEvents: 'none', userSelect: 'none' }}>
            {(test?.logo_url || siteSettings.logo_url)
              ? <img src={test?.logo_url || siteSettings.logo_url} alt="" style={{ width: '280px', height: '280px', objectFit: 'contain' }} />
              : <div style={{ fontSize: '5rem', fontWeight: 900, color: '#212529', whiteSpace: 'nowrap' }}>StudentBrief</div>
            }
          </div>

          {submitError && <div role="alert" style={{ background: '#fff7ed', color: '#9a3412', border: '1px solid #fed7aa', borderRadius: 10, padding: 12, marginBottom: 12, fontSize: 13 }}>{submitError}</div>}

          {currentQuestion && (
            <div style={{ position: 'relative', zIndex: 1 }}>
              {/* Question Card */}
              <div style={{ background: 'white', borderRadius: '14px', padding: '1.25rem', boxShadow: '0 4px 20px rgba(0,0,0,0.06)', marginBottom: '12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                  <span style={{ background: '#E9ECEF', color: '#343A40', padding: '3px 10px', borderRadius: '6px', fontSize: '0.72rem', fontWeight: 700 }}>Q. {currentIndex + 1}</span>
                  {markedReview[currentQuestion.id] && <span style={{ background: '#ede9fe', color: '#7c3aed', padding: '3px 10px', borderRadius: '6px', fontSize: '0.65rem', fontWeight: 700 }}> Marked</span>}
                </div>
                <h2 style={{ fontWeight: 700, color: '#1e293b', fontSize: '0.95rem', lineHeight: 1.6, marginBottom: '12px' }}>{currentTranslation.question || currentQuestion.question}</h2>
                {(currentTranslation.question_image || currentQuestion.question_image) && (
                    <div style={{ background: '#F8F9FA', borderRadius: '10px', padding: '12px', marginBottom: '14px', display: 'flex', justifyContent: 'center', border: '1px solid #DEE2E6' }}>
                      <img src={currentTranslation.question_image || currentQuestion.question_image} alt="Question" style={{ maxWidth: '100%', maxHeight: '200px', objectFit: 'contain' }} />
                    </div>
                  )}

                {/* Options */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {localizedOptions.map((option) => (
                    <button key={option.key} onClick={() => handleAnswer(currentQuestion.id, option.key)} style={{ textAlign: 'left', padding: '10px 12px', borderRadius: '10px', border: `2px solid ${answers[currentQuestion.id] === option.key ? '#212529' : '#DEE2E6'}`, background: answers[currentQuestion.id] === option.key ? '#E9ECEF' : 'white', color: answers[currentQuestion.id] === option.key ? '#343A40' : '#374151', fontWeight: 600, fontSize: '0.85rem', cursor: 'pointer', fontFamily: 'Poppins, sans-serif', display: 'flex', alignItems: 'center', gap: '10px', transition: 'all 0.15s', width: '100%' }}>
                      <span style={{ width: '28px', height: '28px', borderRadius: '50%', background: answers[currentQuestion.id] === option.key ? '#212529' : '#F8F9FA', color: answers[currentQuestion.id] === option.key ? 'white' : '#6C757D', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '0.75rem', flexShrink: 0 }}>{option.key}</span>
                      <span style={{ flex: 1 }}>{option.value}</span>
                      {option.img && <img src={option.img} alt={option.key} style={{ maxWidth: '55%', maxHeight: '120px', width: 'auto', height: 'auto', objectFit: 'contain' }} />}
                    </button>
                  ))}
                </div>
              </div>

              {/* Bottom Navigation */}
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
