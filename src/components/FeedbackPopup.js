'use client'

import { useState, useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { submitPublicEvent } from '@/lib/submitPublicEvent'

const SERVICE_OPTIONS = ['Jobs', 'Results', 'Admit Cards', 'Answer Keys', 'Mock Test', 'Subject Mock', 'PYQ', 'Live Test', 'Syllabus', 'Exam Pattern', 'Articles', 'Careers']

function isAdminPath(pathname) {
  return pathname === '/admin' || pathname.startsWith('/admin/') ||
    pathname === '/sb-control-7f3c9a2e' || pathname.startsWith('/sb-control-7f3c9a2e/')
}

function isActiveTestPath(pathname) {
  return /^\/dashboard\/mock-test\/[^/]+\/?$/.test(pathname || '') ||
    /^\/dashboard\/pyp\/[^/]+\/practice\/?$/.test(pathname || '') ||
    pathname === '/practice-demo'
}

function hasRatedOnDevice() {
  try {
    if (localStorage.getItem('sb_feedback_rated') === '1') return true
  } catch {}
  return document.cookie.split(';').some(value => value.trim() === 'sb_feedback_rated=1')
}

function canShowFeedback() {
  if (hasRatedOnDevice()) return false
  try {
    const lastShown = Number.parseInt(localStorage.getItem('sb_feedback_shown') || '0', 10)
    return !lastShown || lastShown < Date.now() - 24 * 60 * 60 * 1000
  } catch {
    return true
  }
}

function markRatedOnDevice() {
  try {
    localStorage.setItem('sb_feedback_rated', '1')
    localStorage.setItem('sb_feedback_shown', Date.now().toString())
  } catch {}
  document.cookie = 'sb_feedback_rated=1; Max-Age=315360000; Path=/; SameSite=Lax; Secure'
}

function getDevice() {
  const ua = navigator.userAgent
  if (/Android/i.test(ua)) return 'Android'
  if (/iPhone|iPad/i.test(ua)) return 'iOS'
  if (/Windows/i.test(ua)) return 'Windows'
  if (/Mac/i.test(ua)) return 'macOS'
  if (/Linux/i.test(ua)) return 'Linux'
  if (/CrOS/i.test(ua)) return 'ChromeOS'
  return 'Unknown'
}

function serviceFromPath(pathname, searchParams) {
  const resource = searchParams?.get('resource')
  if (resource === 'pyq') return 'PYQ'
  if (resource === 'mock-test') return 'Mock Test'
  if (resource === 'exam-pattern') return 'Exam Pattern'
  if (resource === 'syllabus') return 'Syllabus'
  if (/\/dashboard\/subject-mock|\/subject-mock/.test(pathname)) return 'Subject Mock'
  if (/\/dashboard\/mock-test|\/mock-test/.test(pathname)) return 'Mock Test'
  if (/\/dashboard\/pyp|\/pyqs/.test(pathname)) return 'PYQ'
  if (/\/live-test|\/practice-demo/.test(pathname)) return 'Live Test'
  if (/\/exam-categories/.test(pathname)) return 'Jobs'
  if (/\/syllabus/.test(pathname)) return 'Syllabus'
  if (/\/jobs|\/latest-updates/.test(pathname)) return 'Jobs'
  if (/\/results/.test(pathname)) return 'Results'
  if (/\/admit.?cards?/.test(pathname)) return 'Admit Cards'
  if (/\/answer.?keys?/.test(pathname)) return 'Answer Keys'
  if (/\/articles/.test(pathname)) return 'Articles'
  if (/\/careers/.test(pathname)) return 'Careers'
  return ''
}

function trackServiceLink(event, pathname) {
  if (isAdminPath(pathname) || isActiveTestPath(pathname)) return
  const anchor = event.target?.closest?.('a')
  if (!anchor) return
  const text = (anchor.innerText || anchor.getAttribute('aria-label') || anchor.title || '').trim()
  let targetUrl
  try { targetUrl = new URL(anchor.href, window.location.origin) } catch { return }
  const sameSite = targetUrl.origin === window.location.origin
  const service = serviceFromPath(targetUrl.pathname, targetUrl.searchParams) || serviceFromPath(pathname, new URLSearchParams(window.location.search))
  if (!service) return
  const lowerText = text.toLowerCase()
  let action = 'click'
  if (/\/view\/?$/.test(targetUrl.pathname) || /^view\b/.test(lowerText)) action = 'view'
  else if (/\/download\/?$/.test(targetUrl.pathname) || /download/.test(lowerText)) action = 'download'
  if (!sameSite && action === 'click') return
  if (!sameSite && !/download|view/.test(lowerText)) return
  const card = anchor.closest('article')
  const itemTitle = card?.querySelector('h1,h2,h3,h4')?.textContent?.trim() || text || service
  let locationName = ''
  try { locationName = sessionStorage.getItem('sb_analytics_location') || '' } catch {}
  void submitPublicEvent('analytics_event', {
    service, item_title: itemTitle.slice(0, 250), action,
    page: window.location.pathname, device: getDevice(),
    location_consent: Boolean(locationName), location_name: locationName || null,
  }).catch(() => {})
}

export default function FeedbackPopup() {
  const [show, setShow] = useState(false)
  const [rating, setRating] = useState(0)
  const [likedService, setLikedService] = useState('')
  const [comment, setComment] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [saving, setSaving] = useState(false)
  const pathname = usePathname() || ''

  useEffect(() => {
    const currentPath = window.location.pathname
    if (isAdminPath(pathname) || isAdminPath(currentPath) || isActiveTestPath(pathname) || isActiveTestPath(currentPath) || hasRatedOnDevice()) {
      setShow(false)
      return
    }

    const timer = setTimeout(() => {
      if (canShowFeedback()) setShow(true)
    }, 270000)

    function handleMouseLeave(event) {
      if (event.clientY <= 0 && canShowFeedback()) setShow(true)
    }

    document.addEventListener('mouseleave', handleMouseLeave)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('mouseleave', handleMouseLeave)
    }
  }, [pathname])

  useEffect(() => {
    const handler = event => trackServiceLink(event, pathname || window.location.pathname)
    document.addEventListener('click', handler, true)
    return () => document.removeEventListener('click', handler, true)
  }, [pathname])

  async function handleSubmit() {
    if (!rating || !likedService) return
    setSaving(true)
    const result = await submitPublicEvent('feedback', {
      rating, liked_service: likedService, comment: comment || '',
      page: window.location.pathname, device: getDevice(),
    }, 10000)
    if (!result.ok) {
      alert(result.error || 'Feedback could not be submitted. Please try again.')
      setSaving(false)
      return
    }
    markRatedOnDevice()
    setSubmitted(true)
    setSaving(false)
  }

  function handleClose() {
    try { localStorage.setItem('sb_feedback_shown', Date.now().toString()) } catch {}
    setShow(false)
  }

  if (isAdminPath(pathname) || isActiveTestPath(pathname) || !show) return null

  return (
    <div role="dialog" aria-modal="false" aria-label="Rate your StudentBrief experience" style={{
      position: 'fixed', bottom: '1rem', left: '50%', transform: 'translateX(-50%)',
      zIndex: 99999, width: 'min(92%, 360px)', maxHeight: '80vh', overflowY: 'auto',
      background: '#fff', border: '1px solid #e2e8f0', borderRadius: '16px',
      boxShadow: '0 16px 48px rgba(15,23,42,.2)', padding: '1.15rem',
      fontFamily: 'Poppins, sans-serif',
    }}>
      {submitted ? (
        <div style={{ textAlign: 'center', padding: '.8rem' }}>
          <p style={{ color: '#172f68', fontWeight: 800, fontSize: '.95rem' }}>Thank you for your feedback!</p>
          {rating >= 4 && <a href="https://g.page/r/CQrx6_yARiIDEAI/review" target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer" onClick={() => setShow(false)} style={{ display: 'inline-block', marginTop: '10px', background: '#172f68', color: '#fff', padding: '8px 12px', borderRadius: '8px', fontSize: '.74rem', fontWeight: 800, textDecoration: 'none' }}>Leave Google Review</a>}
          <button type="button" onClick={() => setShow(false)} style={{ display: 'block', margin: '12px auto 0', border: 0, background: '#f1f5f9', color: '#475569', padding: '8px 14px', borderRadius: '8px', cursor: 'pointer' }}>Close</button>
        </div>
      ) : (
        <>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '10px', alignItems: 'center' }}>
            <div>
              <p style={{ fontWeight: 900, color: '#172f68', fontSize: '.95rem' }}>Rate Your Experience</p>
              <p style={{ color: '#64748b', fontSize: '.72rem' }}>How was StudentBrief?</p>
            </div>
            <button type="button" aria-label="Close feedback" onClick={handleClose} style={{ border: 0, width: '30px', height: '30px', borderRadius: '50%', background: '#f1f5f9', color: '#475569', cursor: 'pointer' }}>×</button>
          </div>

          <div role="radiogroup" aria-label="Rate your experience" style={{ display: 'flex', justifyContent: 'center', gap: '8px', margin: '.8rem 0' }}>
            {[1, 2, 3, 4, 5].map(star => (
              <button key={star} type="button" role="radio" aria-checked={rating === star}
                aria-label={star + ' out of 5 stars'} onClick={() => setRating(star)}
                style={{ border: 0, background: 'transparent', padding: '4px', cursor: 'pointer' }}>
                <svg aria-hidden="true" viewBox="0 0 24 24" width="34" height="34" fill={star <= rating ? '#F59E0B' : '#E2E8F0'} stroke="#B45309" strokeWidth="1.1" strokeLinejoin="round">
                  <path d="M12 2.8 14.85 8.6l6.4.93-4.63 4.51 1.09 6.37L12 17.4l-5.71 3.01 1.09-6.37-4.63-4.51 6.4-.93L12 2.8Z" />
                </svg>
              </button>
            ))}
          </div>

          {rating > 0 && (
            <label style={{ display: 'grid', gap: '6px', marginBottom: '.75rem' }}>
              <span style={{ color: '#334155', fontSize: '.76rem', fontWeight: 800 }}>Which service do you like?</span>
              <select required value={likedService} onChange={event => setLikedService(event.target.value)}
                style={{ width: '100%', minHeight: '42px', border: '1px solid #cbd5e1', borderRadius: '9px', padding: '8px 10px', background: '#fff', color: '#1e293b', fontFamily: 'inherit', fontSize: '.8rem' }}>
                <option value="">Select a service</option>
                {SERVICE_OPTIONS.map(service => <option key={service} value={service}>{service}</option>)}
              </select>
            </label>
          )}

          {rating > 0 && rating < 4 && (
            <textarea value={comment} onChange={event => setComment(event.target.value)}
              placeholder="Tell us how we can improve (optional)"
              style={{ width: '100%', boxSizing: 'border-box', minHeight: '68px', padding: '9px', borderRadius: '9px', border: '1px solid #e2e8f0', font: 'inherit', fontSize: '.76rem', resize: 'vertical', marginBottom: '.7rem' }} />
          )}

          {rating >= 4 && <p style={{ color: '#15803d', fontSize: '.72rem', textAlign: 'center', marginBottom: '.65rem' }}>Thank you. Your rating helps us improve.</p>}

          {rating > 0 && (
            <button type="button" onClick={handleSubmit} disabled={saving || !likedService}
              style={{ width: '100%', minHeight: '42px', border: 0, borderRadius: '9px', background: '#172f68', color: '#fff', fontSize: '.82rem', fontWeight: 800, cursor: saving || !likedService ? 'not-allowed' : 'pointer', opacity: saving || !likedService ? .6 : 1 }}>
              {saving ? 'Submitting…' : 'Submit'}
            </button>
          )}
        </>
      )}
    </div>
  )
}
