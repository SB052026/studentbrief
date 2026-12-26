'use client'

import { useEffect, useState } from 'react'
import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'

const questions = {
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

function formatTime(seconds) {
  const safeSeconds = Math.max(0, seconds)
  const hours = Math.floor(safeSeconds / 3600)
  const minutes = Math.floor((safeSeconds % 3600) / 60)
  const remainder = safeSeconds % 60
  return [hours, minutes, remainder].map(value => String(value).padStart(2, '0')).join(':')
}

export default function PracticeDemoClient({ initialLanguage = 'en', endAt }) {
  const [language] = useState(initialLanguage === 'hi' ? 'hi' : 'en')
  const [index, setIndex] = useState(0)
  const [answers, setAnswers] = useState({})
  const [done, setDone] = useState(false)
  const [timeLeft, setTimeLeft] = useState(Math.max(0, Math.ceil((endAt - Date.now()) / 1000)))

  useEffect(() => {
    let timer
    const updateRemaining = () => {
      const remaining = Math.max(0, Math.ceil((endAt - Date.now()) / 1000))
      setTimeLeft(remaining)
      if (remaining <= 0) {
        setDone(true)
        if (timer) clearInterval(timer)
      }
    }
    updateRemaining()
    timer = setInterval(updateRemaining, 1000)
    return () => clearInterval(timer)
  }, [endAt])

  const activeQuestions = questions[language]
  const question = activeQuestions[index]
  const score = activeQuestions.filter((item, questionIndex) => answers[questionIndex] === item.answer).length

  return (
    <div className="page-wrapper">
      <Navbar />
      <main style={{ flex: 1, maxWidth: 760, width: '100%', margin: '0 auto', padding: '24px 16px' }}>
        {!done ? (
          <section style={{ background: '#fff', border: '1px solid #DFE5F2', borderRadius: 14, padding: 18 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <p style={{ color: '#64748b', fontSize: '.82rem' }}>Question {index + 1} of {activeQuestions.length}</p>
              <p aria-label="Time remaining" style={{ color: timeLeft < 300 ? '#b91c1c' : '#172f68', fontWeight: 900, fontVariantNumeric: 'tabular-nums', fontSize: 16 }}>⏱ {formatTime(timeLeft)}</p>
            </div>
            <h1 style={{ color: '#26075F', fontSize: '1.1rem', margin: '12px 0' }}>{question.q}</h1>
            <div style={{ display: 'grid', gap: 9 }}>
              {question.options.map((option, optionIndex) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setAnswers(previous => ({ ...previous, [index]: optionIndex }))}
                  aria-pressed={answers[index] === optionIndex}
                  style={{
                    textAlign: 'left',
                    padding: 12,
                    borderRadius: 9,
                    border: answers[index] === optionIndex ? '2px solid #1a3c8f' : '1px solid #DFE5F2',
                    background: answers[index] === optionIndex ? '#EAF0FF' : '#fff',
                    color: '#1e293b',
                  }}
                >
                  {String.fromCharCode(65 + optionIndex)}. {option}
                </button>
              ))}
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 18, gap: 8 }}>
              <button type="button" disabled={index === 0} onClick={() => setIndex(current => current - 1)} className="btn-primary">
                Previous
              </button>
              {index < activeQuestions.length - 1 ? (
                <button type="button" onClick={() => setIndex(current => current + 1)} className="btn-primary">
                  Next
                </button>
              ) : (
                <button type="button" onClick={() => setDone(true)} className="btn-secondary">
                  Submit Test
                </button>
              )}
            </div>
          </section>
        ) : (
          <section style={{ background: '#fff', border: '1px solid #DFE5F2', borderRadius: 14, padding: 20 }}>
            <h1 style={{ color: '#26075F', fontSize: '1.3rem', fontWeight: 900 }}>Result</h1>
            <p style={{ fontSize: '1.5rem', fontWeight: 900, margin: '10px 0' }}>{score}/{activeQuestions.length}</p>
            <p style={{ color: '#64748b', fontSize: 13 }}>Test time ended or your test was submitted.</p>
          </section>
        )}
      </main>
      <Footer />
    </div>
  )
}
