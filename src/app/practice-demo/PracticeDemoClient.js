'use client'

import { useEffect, useRef, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

const questionBank = {
  en: [
    { q: 'Which is the largest planet in our Solar System?', options: ['Earth', 'Jupiter', 'Mars', 'Venus'], answer: 1 },
    { q: 'What is 15% of 200?', options: ['15', '20', '30', '35'], answer: 2 },
    { q: 'Which part of the Constitution deals with Fundamental Rights?', options: ['Part I', 'Part II', 'Part III', 'Part IV'], answer: 2 },
  ],
  hi: [
    { q: 'हमारे सौरमंडल का सबसे बड़ा ग्रह कौन-सा है?', options: ['पृथ्वी', 'बृहस्पति', 'मंगल', 'शुक्र'], answer: 1 },
    { q: '200 का 15% कितना है?', options: ['15', '20', '30', '35'], answer: 2 },
    { q: 'संविधान का कौन-सा भाग मौलिक अधिकारों से संबंधित है?', options: ['भाग I', 'भाग II', 'भाग III', 'भाग IV'], answer: 2 },
  ],
}

function getConsentedLocation() {
  try {
    const locationName = sessionStorage.getItem('sb_analytics_location') || ''
    return { location_consent: Boolean(locationName), location_name: locationName || null }
  } catch {
    return { location_consent: false, location_name: null }
  }
}

function formatTime(seconds) {
  const safeSeconds = Math.max(0, Math.floor(Number(seconds) || 0))
  const hours = Math.floor(safeSeconds / 3600)
  const minutes = Math.floor((safeSeconds % 3600) / 60)
  const remainder = safeSeconds % 60
  return [hours, minutes, remainder].map(value => String(value).padStart(2, '0')).join(':')
}

export default function PracticeDemoClient({ initialLanguage = 'en', endAt }) {
  const language = initialLanguage === 'hi' ? 'hi' : 'en'
  const activeQuestions = questionBank[language].map((item, index) => ({
    id: String(index + 1),
    question: item.q,
    option_a: item.options[0],
    option_b: item.options[1],
    option_c: item.options[2],
    option_d: item.options[3],
    correct_option: String.fromCharCode(65 + item.answer),
    explanation: '',
  }))
  const [index, setIndex] = useState(0)
  const [answers, setAnswers] = useState({})
  const [markedReview, setMarkedReview] = useState({})
  const [done, setDone] = useState(false)
  const [timeLeft, setTimeLeft] = useState(Math.max(0, Math.ceil((endAt - Date.now()) / 1000)))
  const [selectedCategory, setSelectedCategory] = useState('General')
  const [siteSettings, setSiteSettings] = useState({ logo_url: '' })
  const [showSidebar, setShowSidebar] = useState(false)
  const [questionTimes, setQuestionTimes] = useState({})
  const questionTimesRef = useRef({})
  const questionStartedAtRef = useRef(Date.now())
  const startedAtRef = useRef(Date.now())
  const currentIndexRef = useRef(0)
  const doneRef = useRef(false)
  const finishRef = useRef(null)
  const liveStartedRef = useRef(false)
  const liveCompletedRef = useRef(false)

  useEffect(() => {
    if (liveStartedRef.current) return
    liveStartedRef.current = true
    fetch('/api/analytics/live-test', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'test_start', ...getConsentedLocation() }), keepalive: true,
    }).catch(() => {})
  }, [])

  useEffect(() => {
    async function fetchSettings() {
      try {
        const cached = sessionStorage.getItem('sb_site_settings')
        if (cached) {
          setSiteSettings(previous => ({ ...previous, ...JSON.parse(cached) }))
          return
        }
        const supabase = createClient()
        const { data } = await supabase.from('site_settings').select('*')
        const settings = {}
        data?.forEach(item => { settings[item.key] = item.value })
        setSiteSettings(previous => ({ ...previous, ...settings }))
      } catch {}
    }
    fetchSettings()
  }, [])

  function recordCurrentQuestionTime() {
    const question = activeQuestions[currentIndexRef.current]
    if (!question) return
    const elapsed = Math.max(0, Math.floor((Date.now() - questionStartedAtRef.current) / 1000))
    questionTimesRef.current[question.id] = (questionTimesRef.current[question.id] || 0) + elapsed
    setQuestionTimes({ ...questionTimesRef.current })
    questionStartedAtRef.current = Date.now()
  }

  function finishTest() {
    if (doneRef.current) return
    recordCurrentQuestionTime()
    doneRef.current = true
    if (!liveCompletedRef.current) {
      liveCompletedRef.current = true
      fetch('/api/analytics/live-test', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'test_complete', ...getConsentedLocation() }), keepalive: true,
      }).catch(() => {})
    }
    setDone(true)
  }
  finishRef.current = finishTest

  useEffect(() => {
    const updateRemaining = () => {
      const remaining = Math.max(0, Math.ceil((endAt - Date.now()) / 1000))
      setTimeLeft(remaining)
      if (remaining <= 0) finishRef.current?.()
    }
    updateRemaining()
    const timer = setInterval(updateRemaining, 1000)
    return () => clearInterval(timer)
  }, [endAt])

  function goToQuestion(nextValue) {
    const nextIndex = typeof nextValue === 'function' ? nextValue(currentIndexRef.current) : nextValue
    if (!Number.isInteger(nextIndex) || nextIndex < 0 || nextIndex >= activeQuestions.length || nextIndex === currentIndexRef.current) return
    recordCurrentQuestionTime()
    currentIndexRef.current = nextIndex
    setIndex(nextIndex)
    questionStartedAtRef.current = Date.now()
    setShowSidebar(false)
  }

  function handleSubmit() {
    finishTest()
  }

  function handleMarkReview() {
    const question = activeQuestions[currentIndexRef.current]
    if (!question) return
    setMarkedReview(previous => ({ ...previous, [question.id]: !previous[question.id] }))
  }

  function getQStatus(question, questionIndex) {
    if (answers[question.id] !== undefined && markedReview[question.id]) return 'review-answered'
    if (markedReview[question.id]) return 'review'
    if (answers[question.id] !== undefined) return 'answered'
    if (questionIndex < index) return 'skipped'
    return 'unattempted'
  }

  function getAnswerText(question, key) {
    if (!key) return 'Not Answered'
    const map = { A: question.option_a, B: question.option_b, C: question.option_c, D: question.option_d }
    return map[key] || key
  }

  function getCorrectText(question) {
    const map = { A: question.option_a, B: question.option_b, C: question.option_c, D: question.option_d }
    return map[question.correct_option] || question.correct_option || 'Unavailable'
  }

  const currentQuestion = activeQuestions[index]
  const answeredCount = Object.keys(answers).length
  const markedCount = Object.values(markedReview).filter(Boolean).length
  const skippedCount = activeQuestions.filter((question, questionIndex) => answers[question.id] === undefined && questionIndex < index).length
  const correctCount = activeQuestions.filter(question => answers[question.id] && answers[question.id] === question.correct_option).length
  const wrongCount = Math.max(0, answeredCount - correctCount)

  if (done) {
    const total = activeQuestions.length
    const attempted = answeredCount
    const correct = correctCount
    const wrong = wrongCount
    const left = Math.max(0, total - attempted)
    const duration = Math.max(0, Math.floor((Date.now() - startedAtRef.current) / 1000))
    const accuracy = attempted ? Math.round((correct / attempted) * 100) : 0
    const correctPercent = total ? Math.round((correct / total) * 100) : 0
    const speed = duration ? (attempted / (duration / 60)).toFixed(1) : '0'
    const metrics = [
      ['Total Attempted', attempted],
      ['Total Correct', correct],
      ['Total Left', left],
      ['Total Wrong', wrong],
      ['Correct %', correctPercent + '%'],
      ['Accuracy', accuracy + '%'],
      ['Speed', speed + ' Q/min'],
      ['Total Time', formatTime(duration)],
    ]

    return (
      <div className="sb-assessment-shell sb-assessment-result sb-mock-assessment" style={{ fontFamily: 'Poppins, sans-serif', background: '#F8F5FB', minHeight: '100vh' }}>
        <header style={{ background: '#26075F', minHeight: '56px', padding: '10px 20px', display: 'flex', alignItems: 'center', gap: '12px' }}>
          {siteSettings.logo_url && <img src={siteSettings.logo_url} alt="Logo" style={{ width: '36px', height: '36px', borderRadius: '8px', objectFit: 'cover' }} />}
          <span style={{ fontWeight: 900, color: 'white', fontSize: '1.1rem' }}>Student<span style={{ color: '#F4640B' }}>Brief</span></span>
        </header>
        <main style={{ maxWidth: '900px', margin: '0 auto', padding: '1.5rem 1rem 2rem', width: '100%', boxSizing: 'border-box' }}>
          <div style={{ margin: '0 0 1.15rem', padding: '0.15rem 0' }}>
            <p style={{ margin: '0 0 0.3rem', color: '#64748b', fontSize: '0.72rem', fontWeight: 800, letterSpacing: '0.09em', textTransform: 'uppercase' }}>Live Test Result</p>
            <h1 style={{ margin: 0, color: '#26075F', fontSize: 'clamp(1.25rem, 3.2vw, 1.75rem)', lineHeight: 1.25, fontWeight: 800, overflowWrap: 'anywhere' }}>Live Test</h1>
          </div>
          <section style={{ background: '#ffffff', border: '1px solid #eee8f3', borderRadius: '14px', padding: '1rem', boxShadow: '0 3px 14px rgba(38,7,95,.06)', marginBottom: '1.25rem' }}>
            <div className="sb-live-result-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: '0.65rem' }}>
              {metrics.map(([label, value]) => (
                <div key={label} style={{ background: '#f8f6fa', border: '1px solid #eee8f3', borderRadius: '10px', padding: '0.8rem', textAlign: 'center', minWidth: 0, boxShadow: 'inset 0 1px 0 rgba(255,255,255,.9)' }}>
                  <div style={{ fontSize: '1.05rem', lineHeight: 1.3, fontWeight: 800, color: '#30213c', overflowWrap: 'anywhere' }}>{value}</div>
                  <div style={{ fontSize: '0.66rem', color: '#64748b', fontWeight: 700 }}>{label}</div>
                </div>
              ))}
            </div>
            <style>{'@media (min-width: 640px) { .sb-live-result-grid { grid-template-columns: repeat(3,minmax(0,1fr)) !important; } }'}</style>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', marginTop: '0.85rem', borderTop: '1px solid #e2e8f0', paddingTop: '0.85rem' }}>
              <label htmlFor="live-cutoff" style={{ fontSize: '0.75rem', fontWeight: 700, color: '#334155' }}>Cut-Off Category</label>
              <select id="live-cutoff" value={selectedCategory} onChange={event => setSelectedCategory(event.target.value)} style={{ border: '1px solid #cbd5e1', borderRadius: '8px', padding: '7px 10px', background: 'white', color: '#334155' }}>
                {['General', 'OBC', 'SC', 'ST', 'Women'].map(category => <option key={category} value={category}>{category}</option>)}
              </select>
              <span style={{ fontSize: '0.75rem', color: '#64748b' }}>Cut-Off: Not provided</span>
            </div>
          </section>
          <h2 style={{ fontSize: '1rem', fontWeight: 900, color: '#1e293b', margin: '0 0 0.75rem' }}>Questions &amp; Answers</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
            {activeQuestions.map((question, questionIndex) => {
              const isCorrect = Boolean(answers[question.id] && answers[question.id] === question.correct_option)
              const yourColor = answers[question.id] === undefined ? '#64748b' : isCorrect ? '#f97316' : '#dc2626'
              return (
                <article key={question.id} style={{ background: 'white', borderRadius: '12px', padding: '1rem', boxShadow: '0 2px 10px rgba(15,23,42,.05)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem' }}>
                    <p style={{ fontSize: '0.88rem', fontWeight: 800, color: '#1e293b', margin: 0, flex: 1 }}>{questionIndex + 1}. {question.question}</p>
                    <span style={{ flexShrink: 0, fontSize: '0.68rem', fontWeight: 800, color: '#64748b', whiteSpace: 'nowrap' }}>Time Taken: {questionTimes[question.id] || 0}s</span>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', marginTop: '0.65rem', fontSize: '0.78rem' }}>
                    <div style={{ color: yourColor, fontWeight: 700 }}>Your Answer: {getAnswerText(question, answers[question.id])}</div>
                    <div style={{ color: '#15803d', fontWeight: 700 }}>Correct Answer: {getCorrectText(question)}</div>
                  </div>
                  <details style={{ marginTop: '0.6rem', borderTop: '1px solid #e2e8f0', paddingTop: '0.55rem' }}>
                    <summary style={{ cursor: 'pointer', fontSize: '0.75rem', color: '#475569', fontWeight: 700 }}>Explanation</summary>
                    <p style={{ fontSize: '0.76rem', lineHeight: 1.55, color: '#475569', marginTop: '0.45rem' }}>Explanation is not available for this Live Test question.</p>
                  </details>
                </article>
              )
            })}
          </div>
        </main>
      </div>
    )
  }

  return (
    <div className="sb-assessment-shell sb-assessment-active sb-mock-assessment" style={{ fontFamily: 'Poppins, sans-serif', background: '#F8F5FB', minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <div style={{ background: 'linear-gradient(135deg, #26075F, #590981)', padding: '0 16px', height: '52px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', boxShadow: '0 2px 8px rgba(0,0,0,0.2)', position: 'sticky', top: 0, zIndex: 100 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {siteSettings.logo_url
            ? <img src={siteSettings.logo_url} alt="Logo" style={{ width: '32px', height: '32px', borderRadius: '8px', border: '2px solid rgba(255,255,255,0.3)' }} />
            : <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: '#F4640B', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 900, color: 'white', fontSize: '0.8rem' }}>SB</div>}
          <span style={{ fontWeight: 900, color: 'white', fontSize: '0.9rem', display: 'none' }} className="desktop-only">Student<span style={{ color: '#F4640B' }}>Brief</span></span>
        </div>
        <div style={{ textAlign: 'center', flex: 1, padding: '0 12px' }}>
          <p style={{ color: 'white', fontWeight: 800, fontSize: '0.82rem', lineHeight: 1.2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>Live Test</p>
          <p style={{ color: 'rgba(191,219,254,0.8)', fontSize: '0.62rem' }}>Q {index + 1}/{activeQuestions.length}</p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div style={{ background: timeLeft < 300 ? '#ef4444' : timeLeft < 600 ? '#F4640B' : 'rgba(255,255,255,0.15)', color: 'white', padding: '5px 12px', borderRadius: '8px', fontWeight: 800, fontSize: '0.85rem', border: '1px solid rgba(255,255,255,0.2)', minWidth: '70px', textAlign: 'center' }}>{formatTime(timeLeft)}</div>
          <button onClick={() => setShowSidebar(previous => !previous)} className="mobile-menu-btn" style={{ background: 'rgba(255,255,255,0.15)', border: '1px solid rgba(255,255,255,0.2)', color: 'white', width: '34px', height: '34px', borderRadius: '8px', cursor: 'pointer', fontSize: '1rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>☰</button>
        </div>
      </div>

      <div style={{ display: 'flex', flex: 1, position: 'relative' }}>
        <div className={showSidebar ? 'desktop-sidebar is-open' : 'desktop-sidebar'} style={{ width: '260px', minWidth: '260px', background: 'white', boxShadow: '2px 0 8px rgba(0,0,0,0.1)', overflowY: 'auto', position: 'sticky', top: '52px', height: 'calc(100vh - 52px)' }}>
          <style>{'@media (min-width: 768px) { .desktop-sidebar { display: block !important; } .mobile-menu-btn { display: none !important; } .mobile-overlay { display: none !important; } } @media (max-width: 767px) { .desktop-sidebar { display: none !important; position: fixed !important; top: 52px !important; left: 0 !important; bottom: 0 !important; z-index: 99 !important; } .desktop-sidebar.is-open { display: block !important; } }'}</style>
          <div style={{ padding: '16px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '6px', marginBottom: '16px' }}>
              <div style={{ background: '#dcfce7', borderRadius: '8px', padding: '8px', textAlign: 'center' }}><div style={{ fontSize: '1.1rem', fontWeight: 900, color: '#16a34a' }}>{answeredCount}</div><p style={{ fontSize: '0.55rem', color: '#166534', fontWeight: 600 }}>Answered</p></div>
              <div style={{ background: '#fee2e2', borderRadius: '8px', padding: '8px', textAlign: 'center' }}><div style={{ fontSize: '1.1rem', fontWeight: 900, color: '#dc2626' }}>{activeQuestions.length - answeredCount}</div><p style={{ fontSize: '0.55rem', color: '#991b1b', fontWeight: 600 }}>Not Answered</p></div>
              <div style={{ background: '#fef3c7', borderRadius: '8px', padding: '8px', textAlign: 'center' }}><div style={{ fontSize: '1.1rem', fontWeight: 900, color: '#d97706' }}>{skippedCount}</div><p style={{ fontSize: '0.55rem', color: '#92400e', fontWeight: 600 }}>Skipped</p></div>
              <div style={{ background: '#ede9fe', borderRadius: '8px', padding: '8px', textAlign: 'center' }}><div style={{ fontSize: '1.1rem', fontWeight: 900, color: '#7c3aed' }}>{markedCount}</div><p style={{ fontSize: '0.55rem', color: '#5b21b6', fontWeight: 600 }}>Marked</p></div>
            </div>

            <div style={{ marginBottom: '12px', display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {[
                { color: '#22c55e', label: 'Answered' },
                { color: '#ef4444', label: 'Skipped' },
                { color: '#7c3aed', label: 'Marked' },
                { color: '#e2e8f0', label: 'Not Visited' },
              ].map(item => <div key={item.label} style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><div style={{ width: '10px', height: '10px', borderRadius: '2px', background: item.color }} /><span style={{ fontSize: '0.55rem', color: '#64748b' }}>{item.label}</span></div>)}
            </div>

            <p style={{ fontSize: '0.68rem', fontWeight: 700, color: '#26075F', marginBottom: '8px' }}>Questions</p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
              {activeQuestions.map((question, questionIndex) => {
                const status = getQStatus(question, questionIndex)
                const colors = {
                  answered: { bg: '#22c55e', color: 'white' },
                  review: { bg: '#7c3aed', color: 'white' },
                  'review-answered': { bg: '#7c3aed', color: 'white' },
                  skipped: { bg: '#ef4444', color: 'white' },
                  unattempted: { bg: '#F8F5FB', color: '#64748b' },
                }
                const color = colors[status]
                return <button key={question.id} onClick={() => goToQuestion(questionIndex)} style={{ width: '32px', height: '32px', borderRadius: '6px', border: questionIndex === index ? '2px solid #26075F' : 'none', cursor: 'pointer', fontWeight: 700, fontSize: '0.72rem', background: color.bg, color: color.color, fontFamily: 'Poppins, sans-serif' }}>{questionIndex + 1}</button>
              })}
            </div>

            <button onClick={handleSubmit} style={{ width: '100%', marginTop: '16px', padding: '10px', background: 'linear-gradient(135deg, #ef4444, #dc2626)', color: 'white', border: 'none', borderRadius: '10px', fontWeight: 700, cursor: 'pointer', fontFamily: 'Poppins, sans-serif', fontSize: '0.82rem' }}>Submit Test</button>
          </div>
        </div>

        {showSidebar && <div onClick={() => setShowSidebar(false)} className="mobile-overlay" style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.3)', zIndex: 98, top: '52px' }} />}

        <div className="sb-question-stage" style={{ flex: 1, padding: '16px', maxWidth: '800px', margin: '0 auto', width: '100%', position: 'relative' }}>
          <div style={{ position: 'fixed', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', zIndex: 0, opacity: 0.04, pointerEvents: 'none', userSelect: 'none' }}>
            {siteSettings.logo_url ? <img src={siteSettings.logo_url} alt="" style={{ width: '280px', height: '280px', objectFit: 'contain' }} /> : <div style={{ fontSize: '5rem', fontWeight: 900, color: '#26075F', whiteSpace: 'nowrap' }}>StudentBrief</div>}
          </div>

          <div style={{ position: 'relative', zIndex: 1 }}>
            <div style={{ background: 'white', borderRadius: '14px', padding: '1.25rem', boxShadow: '0 4px 20px rgba(0,0,0,0.06)', marginBottom: '12px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                <span style={{ background: '#dbeafe', color: '#1e40af', padding: '3px 10px', borderRadius: '6px', fontSize: '0.72rem', fontWeight: 700 }}>Q. {index + 1}</span>
                {markedReview[currentQuestion.id] && <span style={{ background: '#ede9fe', color: '#7c3aed', padding: '3px 10px', borderRadius: '6px', fontSize: '0.65rem', fontWeight: 700 }}>Marked</span>}
              </div>
              <h2 style={{ fontWeight: 700, color: '#1e293b', fontSize: '0.95rem', lineHeight: 1.6, marginBottom: '12px' }}>{currentQuestion.question}</h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {['A', 'B', 'C', 'D'].map((key, optionIndex) => {
                  const optionValue = [currentQuestion.option_a, currentQuestion.option_b, currentQuestion.option_c, currentQuestion.option_d][optionIndex]
                  const selected = answers[currentQuestion.id] === key
                  return <button key={key} onClick={() => setAnswers(previous => ({ ...previous, [currentQuestion.id]: key }))} style={{ textAlign: 'left', padding: '10px 12px', borderRadius: '10px', border: '2px solid ' + (selected ? '#26075F' : '#e2e8f0'), background: selected ? '#dbeafe' : 'white', color: selected ? '#1e40af' : '#374151', fontWeight: 600, fontSize: '0.85rem', cursor: 'pointer', fontFamily: 'Poppins, sans-serif', display: 'flex', alignItems: 'center', gap: '10px', transition: 'all 0.15s', width: '100%' }}>
                    <span style={{ width: '28px', height: '28px', borderRadius: '50%', background: selected ? '#26075F' : '#F8F5FB', color: selected ? 'white' : '#64748b', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '0.75rem', flexShrink: 0 }}>{key}</span>
                    <span style={{ flex: 1 }}>{optionValue}</span>
                  </button>
                })}
              </div>
            </div>

            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button onClick={() => goToQuestion(previous => Math.max(0, previous - 1))} disabled={index === 0} style={{ flex: 1, minWidth: '80px', padding: '10px', background: 'white', color: '#26075F', border: '2px solid #26075F', borderRadius: '10px', fontWeight: 700, cursor: index === 0 ? 'not-allowed' : 'pointer', fontFamily: 'Poppins, sans-serif', fontSize: '0.8rem', opacity: index === 0 ? 0.4 : 1 }}>Previous</button>
              <button onClick={handleMarkReview} style={{ flex: 1, minWidth: '120px', padding: '10px', background: markedReview[currentQuestion.id] ? '#7c3aed' : 'white', color: markedReview[currentQuestion.id] ? 'white' : '#7c3aed', border: '2px solid #7c3aed', borderRadius: '10px', fontWeight: 700, cursor: 'pointer', fontFamily: 'Poppins, sans-serif', fontSize: '0.8rem' }}>{markedReview[currentQuestion.id] ? 'Unmark' : 'Mark Review'}</button>
              {index === activeQuestions.length - 1
                ? <button onClick={handleSubmit} style={{ flex: 1, minWidth: '100px', padding: '10px', background: 'linear-gradient(135deg, #F4640B, #FDB10D)', color: 'white', border: 'none', borderRadius: '10px', fontWeight: 700, cursor: 'pointer', fontFamily: 'Poppins, sans-serif', fontSize: '0.8rem' }}>Submit ✓</button>
                : <button onClick={() => goToQuestion(previous => Math.min(activeQuestions.length - 1, previous + 1))} style={{ flex: 1, minWidth: '100px', padding: '10px', background: 'linear-gradient(135deg, #26075F, #590981)', color: 'white', border: 'none', borderRadius: '10px', fontWeight: 700, cursor: 'pointer', fontFamily: 'Poppins, sans-serif', fontSize: '0.8rem' }}>Save &amp; Next</button>}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
