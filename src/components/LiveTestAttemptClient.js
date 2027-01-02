'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import NewtonCradle from '@/components/ui/NewtonCradle'

function formatTime(value) {
  const total = Math.max(0, Math.ceil(value))
  return [Math.floor(total / 3600), Math.floor((total % 3600) / 60), total % 60].map(n => String(n).padStart(2, '0')).join(':')
}

export default function LiveTestAttemptClient() {
  const params = useSearchParams()
  const router = useRouter()
  const [session, setSession] = useState(null)
  const [questions, setQuestions] = useState([])
  const [answers, setAnswers] = useState({})
  const [index, setIndex] = useState(0)
  const [language, setLanguage] = useState(params.get('language') || 'en')
  const [remaining, setRemaining] = useState(0)
  const [result, setResult] = useState(null)
  const [review, setReview] = useState([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const submittedRef = useRef(false)
  const offsetRef = useRef(0)

  useEffect(() => {
    let active = true
    fetch('/api/live-test/session', { cache: 'no-store', credentials: 'same-origin' })
      .then(async response => {
        const payload = await response.json().catch(() => ({}))
        if (!response.ok || !payload.ok) throw new Error(payload.error || 'Live Test session unavailable.')
        if (!active) return
        setSession(payload)
        setQuestions(payload.questions || [])
        setAnswers(payload.answers || {})
        offsetRef.current = Number(payload.serverNow) - Date.now()
        setRemaining(Math.max(0, (payload.endAt - (Date.now() + offsetRef.current)) / 1000))
        if (payload.submitted) {
          submittedRef.current = true
          setResult(payload.submitted)
          setReview(payload.review || [])
        }
        const available = payload.test?.languages || ['en']
        if (!available.includes(language)) setLanguage(available[0])
      })
      .catch(e => { if (active) setError(e.message || 'Live Test could not load.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  const submit = useCallback(async () => {
    if (submittedRef.current || submitting) return
    submittedRef.current = true
    setSubmitting(true)
    setError('')
    try {
      const response = await fetch('/api/live-test/session', {
        method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'submit', answers }),
      })
      const payload = await response.json().catch(() => ({}))
      if (!response.ok || !payload.ok) throw new Error(payload.error || 'Submission failed.')
      setResult(payload.result)
      setReview(payload.review || [])
    } catch (e) {
      submittedRef.current = false
      setError(e.message || 'Submission failed. Retry immediately.')
    } finally { setSubmitting(false) }
  }, [answers, submitting])

  useEffect(() => {
    if (!session || result || loading || !Object.keys(answers).length) return
    const timer = setTimeout(async () => {
      try {
        const response = await fetch('/api/live-test/session', {
          method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'save', answers }),
        })
        const payload = await response.json().catch(() => ({}))
        if (!response.ok || !payload.ok) throw new Error(payload.error || 'Answer autosave failed.')
      } catch (saveError) {
        setError(saveError.message || 'Answer autosave failed. Check your connection.')
      }
    }, 350)
    return () => clearTimeout(timer)
  }, [answers, session, result, loading])

  useEffect(() => {
    if (!session || result) return
    const tick = () => {
      const seconds = Math.max(0, (session.endAt - (Date.now() + offsetRef.current)) / 1000)
      setRemaining(seconds)
      if (seconds <= 0) submit()
    }
    tick()
    const timer = setInterval(tick, 500)
    return () => clearInterval(timer)
  }, [session, result, submit])

  if (loading) return <main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: '#F8F9FA' }}><NewtonCradle label="Loading Live Test" /></main>
  if (error && !session) return <main style={{ maxWidth: 600, margin: '50px auto', padding: 20 }}><h1 style={{ color: '#991b1b', fontWeight: 900 }}>Live Test unavailable</h1><p style={{ marginTop: 10, color: '#495057' }}>{error}</p><button onClick={() => router.replace('/live-test')} style={{ marginTop: 16, padding: '10px 14px', background: '#212529', color: '#fff', border: 0, borderRadius: 8 }}>Back</button></main>

  const keys = ['A','B','C','D']

  if (result) return <main style={{ maxWidth: 700, margin: '40px auto', padding: 20, color: '#212529' }}>
    <section style={{ background: '#fff', border: '1px solid #DEE2E6', borderRadius: 14, padding: 24 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}><div><p style={{ color: '#495057', fontWeight: 900, fontSize: 12 }}>LIVE TEST SUBMITTED</p><h1 style={{ fontSize: 24, fontWeight: 900, marginTop: 5 }}>{session?.test?.title || 'Live Test'} · Result</h1></div>{(session?.test?.languages || []).length > 1 && <select value={language} onChange={e => setLanguage(e.target.value)} aria-label="Review language" style={{ padding: 8, borderRadius: 7, color: '#212529', background: '#fff' }}>{session.test.languages.map(l => <option key={l} value={l}>{l === 'hi' ? 'हिन्दी' : 'English'}</option>)}</select>}</div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 10, marginTop: 18 }}>
        {[[ 'Total', result.total_questions ],[ 'Correct', result.correct_count ],[ 'Wrong', result.wrong_count ],[ 'Skipped', result.skipped_count ]].map(([name,value]) => <div key={name} style={{ background: '#F8F9FA', padding: 14, borderRadius: 9, textAlign: 'center' }}><strong style={{ display: 'block', fontSize: 24 }}>{value}</strong><span style={{ color: '#6C757D', fontSize: 12 }}>{name}</span></div>)}
      </div>
      <p style={{ color: '#6C757D', fontSize: 12, marginTop: 16 }}>Your answers were submitted and scored on the server.</p>
    </section>
    <section style={{ marginTop: 16, display: 'grid', gap: 10 }}>
      {questions.map((q, i) => {
        const checked = review.find(item => item.id === q.id)
        const answer = result.answers?.[q.id] || answers[q.id]
        const localizedReview = checked?.translations?.[language] || {}
        const localizedQuestion = q.translations?.[language] || {}
        return <article key={q.id} style={{ background: '#fff', border: '1px solid #DEE2E6', borderRadius: 12, padding: 16 }}>
          <strong>{i + 1}. {localizedReview.question || localizedQuestion.question || q.question}</strong>
          {(localizedReview.question_image || localizedQuestion.question_image || q.question_image) && <img src={localizedReview.question_image || localizedQuestion.question_image || q.question_image} alt="Question" style={{ display: 'block', maxWidth: '100%', maxHeight: 220, width: 'auto', height: 'auto', objectFit: 'contain', marginTop: 8 }}/>}
          {keys.map(key => {
            const field = 'option_' + key.toLowerCase()
            return (
              <div key={key} style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 7, color: checked?.correct_option === key ? '#15803d' : '#495057' }}>
                <b>{key}.</b><span>{localizedReview[field] || localizedQuestion[field] || q[field]}</span>
                {(localizedReview[field + '_image'] || localizedQuestion[field + '_image'] || q[field + '_image']) && <img src={localizedReview[field + '_image'] || localizedQuestion[field + '_image'] || q[field + '_image']} alt={'Option ' + key} style={{ maxWidth: 220, maxHeight: 120, width: 'auto', height: 'auto', objectFit: 'contain' }} />}
              </div>
            )
          })}
          <p style={{ marginTop: 8, fontSize: 13 }}>Your answer: {answer || 'Not answered'} · Correct: {checked?.correct_option || 'Unavailable'}</p>
          {(localizedReview.explanation || checked?.explanation || localizedReview.explanation_image || checked?.explanation_image) && <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px solid #DEE2E6' }}>{localizedReview.explanation || checked?.explanation ? <p style={{ fontSize: 13, lineHeight: 1.6 }}>{localizedReview.explanation || checked?.explanation}</p> : null}{(localizedReview.explanation_image || checked?.explanation_image) && <img src={localizedReview.explanation_image || checked?.explanation_image} alt="Explanation" style={{ display: 'block', maxWidth: '100%', maxHeight: 260, width: 'auto', height: 'auto', objectFit: 'contain', marginTop: 8 }}/>}</div>}
        </article>
      })}
    </section>
  </main>

  const question = questions[index]
  const translated = question?.translations?.[language] || {}
  const selected = answers[question?.id]
  return <main style={{ minHeight: '100vh', background: '#F8F9FA', padding: '14px', color: '#212529' }}>
    <header style={{ maxWidth: 900, margin: '0 auto', background: '#212529', color: '#fff', borderRadius: 12, padding: 14, display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
      <div><h1 style={{ fontWeight: 900 }}>{session?.test?.title}</h1><p style={{ fontSize: 12, opacity: .8 }}>{session?.test?.exam_name || 'Live Test'} · Question {index + 1}/{questions.length}</p></div>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        {(session?.test?.languages || []).length > 1 && <select value={language} onChange={e => setLanguage(e.target.value)} aria-label="Question language" style={{ padding: 8, borderRadius: 7, color: '#212529', background: '#fff' }}>{session.test.languages.map(l => <option key={l} value={l}>{l === 'hi' ? 'हिन्दी' : 'English'}</option>)}</select>}
        <strong style={{ fontVariantNumeric: 'tabular-nums', background: remaining < 300 ? '#b91c1c' : 'rgba(255,255,255,.16)', padding: '8px 12px', borderRadius: 8 }}>{formatTime(remaining)}</strong>
      </div>
    </header>
    {error && <p role="alert" style={{ maxWidth: 900, margin: '12px auto', color: '#991b1b', background: '#fef2f2', padding: 10, borderRadius: 8 }}>{error}</p>}
    <section style={{ maxWidth: 900, margin: '14px auto', background: '#fff', border: '1px solid #DEE2E6', borderRadius: 12, padding: 18 }}>
      <div style={{ color: '#6C757D', fontSize: 12, fontWeight: 800 }}>QUESTION {index + 1}</div>
      <h2 style={{ fontSize: 18, fontWeight: 800, lineHeight: 1.6, margin: '12px 0' }}>{translated.question || question?.question}</h2>
      {(translated.question_image || question?.question_image) && <img src={translated.question_image || question.question_image} alt="" style={{ display: 'block', maxWidth: '100%', maxHeight: 220, width: 'auto', height: 'auto', objectFit: 'contain', marginBottom: 12 }}/>}
      <div style={{ display: 'grid', gap: 9 }}>{keys.map(key => {
        const field = 'option_' + key.toLowerCase()
        const value = translated[field] || question?.[field]
        const image = translated[field + '_image'] || question?.[field + '_image']
        return <button key={key} type="button" onClick={() => setAnswers(prev => ({ ...prev, [question.id]: key }))} style={{ display: 'flex', gap: 10, alignItems: 'center', textAlign: 'left', border: selected === key ? '2px solid #212529' : '1px solid #cbd5e1', background: selected === key ? '#eff6ff' : '#fff', color: '#212529', borderRadius: 9, padding: 12, fontWeight: 650 }}>
          <span style={{ width: 28, height: 28, borderRadius: 99, display: 'grid', placeItems: 'center', background: selected === key ? '#212529' : '#DEE2E6', color: selected === key ? '#fff' : '#334155', flexShrink: 0 }}>{key}</span><span style={{ flex: 1 }}>{value}</span>{image && <img src={image} alt={key} style={{ maxWidth: '100%', maxHeight: 120, width: 'auto', height: 'auto', objectFit: 'contain' }} />}
        </button>
      })}</div>
    </section>
    <nav style={{ maxWidth: 900, margin: '0 auto', display: 'flex', justifyContent: 'space-between', gap: 8 }}>
      <button disabled={index === 0} onClick={() => setIndex(v => Math.max(0, v - 1))} style={{ ...navButton, opacity: index === 0 ? .5 : 1 }}>Previous</button>
      {index < questions.length - 1 ? <button onClick={() => setIndex(v => Math.min(questions.length - 1, v + 1))} style={navButton}>Next</button> : <button disabled={submitting} onClick={submit} style={{ ...navButton, background: '#495057' }}>{submitting ? 'Submitting…' : 'Submit Test'}</button>}
    </nav>
    <p style={{ maxWidth: 900, margin: '12px auto', fontSize: 12, color: '#6C757D' }}>{Object.keys(answers).length} of {questions.length} answered. Test will auto-submit when the server timer expires.</p>
  </main>
}

const navButton = { padding: '11px 18px', background: '#212529', color: '#fff', border: 0, borderRadius: 8, fontWeight: 800, cursor: 'pointer' }
