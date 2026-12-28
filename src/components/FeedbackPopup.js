'use client'

import { useState, useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { submitPublicEvent } from '@/lib/submitPublicEvent'

function isAdminPath(pathname) {
  return pathname === '/admin' || pathname.startsWith('/admin/') ||
    pathname === '/sb-control-7f3c9a2e' || pathname.startsWith('/sb-control-7f3c9a2e/')
}

function hasRatedOnDevice() {
  try {
    if (localStorage.getItem('sb_feedback_rated') === '1') return true
  } catch {
    // Fall back to a first-party cookie when localStorage is unavailable.
  }
  return document.cookie.split(';').some(value => value.trim() === 'sb_feedback_rated=1')
}

function markRatedOnDevice() {
  try {
    localStorage.setItem('sb_feedback_rated', '1')
    localStorage.setItem('sb_feedback_shown', Date.now().toString())
  } catch {
    // The first-party cookie below preserves the device flag when storage is blocked.
  }
  document.cookie = 'sb_feedback_rated=1; Max-Age=315360000; Path=/; SameSite=Lax; Secure'
}

export default function FeedbackPopup() {
  const [show, setShow] = useState(false)
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [saving, setSaving] = useState(false)
  const pathname = usePathname()

  useEffect(() => {
    const currentPath = window.location.pathname
    if (isAdminPath(pathname || currentPath) || isAdminPath(currentPath) || hasRatedOnDevice()) {
      setShow(false)
      return
    }

    function canShowFeedback() {
      if (hasRatedOnDevice()) return false
      try {
        const lastShown = localStorage.getItem('sb_feedback_shown')
        const dayAgo = Date.now() - 24 * 60 * 60 * 1000
        return !lastShown || Number.parseInt(lastShown, 10) < dayAgo
      } catch {
        return true
      }
    }

    const timer = setTimeout(() => {
      if (canShowFeedback()) setShow(true)
    }, 30000)

    function handleMouseLeave(event) {
      if (event.clientY <= 0 && canShowFeedback()) setShow(true)
    }

    document.addEventListener('mouseleave', handleMouseLeave)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('mouseleave', handleMouseLeave)
    }
  }, [pathname])

  function getDevice() {
    const ua = navigator.userAgent
    if (/Android/i.test(ua)) return 'Android'
    if (/iPhone|iPad/i.test(ua)) return 'iOS'
    if (/Windows/i.test(ua)) return 'Windows'
    if (/Mac/i.test(ua)) return 'MacOS'
    return 'Unknown'
  }

  async function handleSubmit() {
    if (rating === 0) return alert('Please select a rating!')
    setSaving(true)

    const result = await submitPublicEvent('feedback', {
      rating,
      comment: comment || '',
      page: window.location.pathname,
      device: getDevice(),
    }, 10000)
    if (!result.ok) {
      alert(result.error || 'Feedback send nahi ho saka. Dobara try karein!')
      setSaving(false)
      return
    }

    markRatedOnDevice()
    setSubmitted(true)
    setSaving(false)
  }

  function handleClose() {
    try {
      localStorage.setItem('sb_feedback_shown', Date.now().toString())
    } catch {
      // Ignore unavailable browser storage.
    }
    setShow(false)
  }

  if (isAdminPath(pathname || '') || !show) return null

  return (
    <div style={{
      position: 'fixed', bottom: '1rem', left: '50%', transform: 'translateX(-50%)',
      zIndex: 99999, width: '90%', maxWidth: '340px',
      background: 'white', borderRadius: '20px',
      boxShadow: '0 20px 60px rgba(0,0,0,0.2)',
      padding: '1.5rem', fontFamily: 'Poppins, sans-serif',
      animation: 'slideUp 0.3s ease'
    }}>
      <style>{`
        @keyframes slideUp {
          from { transform: translateX(-50%) translateY(100px); opacity: 0; }
          to { transform: translateX(-50%) translateY(0); opacity: 1; }
        }
      `}</style>

      {submitted ? (
        <div style={{ textAlign: 'center', padding: '1rem' }}>
          <p style={{ fontSize: '2.5rem', marginBottom: '0.5rem' }}>
            {rating >= 4 ? '' : ''}
          </p>
          <p style={{ fontWeight: 700, color: '#1a3c8f', fontSize: '0.95rem' }}>
            Thank you for your feedback!
          </p>
          {rating >= 4 && (
            <a href="https://g.page/r/CQrx6_yARiIDEAI/review" target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer" onClick={() => setShow(false)} style={{ display: 'inline-block', marginTop: '0.5rem', background: '#1a3c8f', color: 'white', padding: '8px 14px', borderRadius: '8px', fontSize: '0.78rem', fontWeight: 700, textDecoration: 'none' }}>
              Leave Google Review
            </a>
          )}
          <button type="button" onClick={() => setShow(false)} style={{ display: 'block', margin: '0.75rem auto 0', background: 'transparent', border: 'none', color: '#64748b', fontSize: '0.75rem', cursor: 'pointer' }}>
            Close
          </button>
        </div>
      ) : (
        <>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <div>
              <p style={{ fontWeight: 800, color: '#1a3c8f', fontSize: '0.95rem', marginBottom: '2px' }}>Rate Your Experience</p>
              <p style={{ fontSize: '0.72rem', color: '#64748b' }}>How was StudentBrief?</p>
            </div>
            <button type="button" onClick={handleClose} style={{ background: '#f1f5f9', border: 'none', width: '28px', height: '28px', borderRadius: '50%', cursor: 'pointer', fontSize: '0.8rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>✕</button>
          </div>

          {/* Stars */}
          <div role="radiogroup" aria-label="Rate your experience" style={{ display: 'flex', justifyContent: 'center', gap: '8px', marginBottom: '1rem' }}>
            {[1, 2, 3, 4, 5].map(star => (
              <button
                key={star}
                type="button"
                role="radio"
                aria-checked={rating === star}
                aria-label={`${star} out of 5 stars`}
                title={`${star} out of 5 stars`}
                onClick={() => setRating(star)}
                style={{ background: 'transparent', border: 'none', padding: '4px', cursor: 'pointer', lineHeight: 0, borderRadius: '6px', transition: 'transform 0.12s', transform: rating === star ? 'scale(1.12)' : 'scale(1)' }}
              >
                <svg aria-hidden="true" viewBox="0 0 24 24" width="34" height="34" fill={star <= rating ? '#F59E0B' : '#E2E8F0'} stroke={star <= rating ? '#B45309' : '#94A3B8'} strokeWidth="1.25" strokeLinejoin="round" style={{ display: 'block' }}>
                  <path d="M12 2.8 14.85 8.6l6.4.93-4.63 4.51 1.09 6.37L12 17.4l-5.71 3.01 1.09-6.37-4.63-4.51 6.4-.93L12 2.8Z" />
                </svg>
              </button>
            ))}
          </div>

          {rating > 0 && rating < 4 && (
            <textarea
              value={comment}
              onChange={e => setComment(e.target.value)}
              placeholder="Tell us how we can improve..."
              style={{ width: '100%', padding: '10px', borderRadius: '10px', border: '1.5px solid #e2e8f0', fontSize: '0.82rem', fontFamily: 'Poppins, sans-serif', outline: 'none', resize: 'none', height: '70px', boxSizing: 'border-box', marginBottom: '0.75rem' }}
            />
          )}

          {rating >= 4 && (
            <p style={{ fontSize: '0.75rem', color: '#16a34a', textAlign: 'center', marginBottom: '0.75rem', fontWeight: 600 }}>
               Great! Please also leave a Google Review!
            </p>
          )}

          {rating > 0 && (
            <button type="button" onClick={handleSubmit} disabled={saving} style={{ width: '100%', padding: '12px', borderRadius: '12px', background: 'linear-gradient(135deg, #1a3c8f, #2952c4)', color: 'white', border: 'none', fontWeight: 700, fontSize: '0.9rem', cursor: 'pointer', fontFamily: 'Poppins, sans-serif' }}>
              {saving ? 'Submitting...' : 'Submit Rating'}
            </button>
          )}
        </>
      )}
    </div>
  )
}
