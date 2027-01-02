'use client'

import NewtonCradle from '@/components/ui/NewtonCradle'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { submitPublicEvent } from '@/lib/submitPublicEvent'
import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'

export default function PYPInstructionsPage({ params, searchParams }) {
  const [pyp, setPyp] = useState(null)
  const [examSlug, setExamSlug] = useState(null)
  const [subject, setSubject] = useState(null)
  const [topic, setTopic] = useState(null)
  const [backHref, setBackHref] = useState('/dashboard/pyp')
  const [instructions, setInstructions] = useState('')
  const [loading, setLoading] = useState(true)
  const [locStatus, setLocStatus] = useState('')
  const [shareLocation, setShareLocation] = useState(false)

  useEffect(() => {
    try { setShareLocation(Boolean(sessionStorage.getItem('sb_analytics_location'))) } catch {}
  }, [])

  useEffect(() => {
    async function fetchData() {
      const [resolvedParams, resolvedSearchParams] = await Promise.all([params, searchParams || Promise.resolve({})])
      const { id } = resolvedParams
      const selectedExamSlug = resolvedSearchParams.exam || null
      const selectedSubject = typeof resolvedSearchParams.subject === 'string' ? resolvedSearchParams.subject.trim() : null
      const selectedTopic = typeof resolvedSearchParams.topic === 'string' ? resolvedSearchParams.topic.trim() : null
      const requestedBack = resolvedSearchParams.back
      const safeBack = typeof requestedBack === 'string' && requestedBack.startsWith('/pyqs/') && !requestedBack.startsWith('//') && !requestedBack.includes('\\')
        ? requestedBack
        : '/dashboard/pyp'
      setExamSlug(selectedExamSlug)
      setSubject(selectedSubject || null)
      setTopic(selectedTopic || null)
      setBackHref(safeBack)
      const supabase = createClient()
      const [{ data: pypData }, { data: instrData }] = await Promise.all([
        (() => { let query = supabase.from('pyp').select('*').eq('id', id); if (selectedExamSlug) query = query.eq('exam_slug', selectedExamSlug); return query.single() })(),
        supabase.from('site_settings').select('value').eq('key', 'pyp_instructions').single(),
      ])
      let countQuery = supabase
        .from('guest_pyp_questions')
        .select('id', { count: 'exact', head: true })
        .eq('pyp_id', id)
      if (selectedSubject) countQuery = countQuery.eq('category', selectedSubject)
      if (selectedTopic) countQuery = countQuery.eq('topic', selectedTopic)
      const { count: questionCount } = await countQuery
      setPyp(pypData)
      let instr = instrData?.value || ''
      instr = instr.replace('{questions}', questionCount ?? '?')
      setInstructions(instr)
      setLoading(false)
    }
    fetchData()
  }, [params, searchParams])

  async function getLocation() {
    return new Promise((resolve) => {
      if (!navigator.geolocation) { resolve({ lat: null, lng: null, name: null }); return }
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const lat = pos.coords.latitude, lng = pos.coords.longitude
          resolve({ lat, lng, name: lat.toFixed(4) + ', ' + lng.toFixed(4) })
        },
        () => resolve({ lat: null, lng: null, name: null }),
        { timeout: 3000, maximumAge: 60000 }
      )
    })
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

  async function handleStart() {
    const { id } = await params
    setLocStatus(shareLocation ? 'Location sharing is optional. You can deny the browser prompt and continue.' : '')
    const location = shareLocation ? await getLocation() : { lat: null, lng: null, name: null }
    const locationConsent = location.lat !== null && location.lng !== null
    if (shareLocation && !locationConsent) setShareLocation(false)
    try {
      if (locationConsent) sessionStorage.setItem('sb_analytics_location', location.name)
      else sessionStorage.removeItem('sb_analytics_location')
    } catch {}
    await submitPublicEvent('user_activity', {
      test_id: id, test_type: 'pyp', test_title: pyp?.exam_name,
      location_consent: locationConsent,
      location_lat: locationConsent ? location.lat : null,
      location_lng: locationConsent ? location.lng : null,
      location_name: locationConsent ? location.name : null,
      device: getDevice(),
    })
    setLocStatus('')
    const query = new URLSearchParams()
    if (examSlug) query.set('exam', examSlug)
    if (subject) query.set('subject', subject)
    if (topic) query.set('topic', topic)
    if (backHref.startsWith('/pyqs/')) query.set('back', backHref)
    const suffix = query.toString()
    const practiceUrl = '/dashboard/pyp/' + encodeURIComponent(id) + '/practice' + (suffix ? '?' + suffix : '')
    window.location.assign(practiceUrl)
  }

  if (!loading && !pyp) return <div className="page-wrapper"><Navbar /><main className="sb-page-container"><h1>Previous year paper not available for this exam.</h1></main><Footer /></div>

  if (loading) return (
    <div className="page-wrapper">
      <Navbar />
      <div style={{ textAlign: 'center', padding: '3rem' }}><NewtonCradle /></div>
      <Footer />
    </div>
  )

  return (
    <div className="page-wrapper">
      <Navbar />
      <main className="sb-assessment-instructions" style={{ flex: 1, maxWidth: '700px', margin: '0 auto', width: '100%', padding: '1.5rem 1rem' }}>
        <div style={{ background: 'linear-gradient(135deg, #590981, #F4640B)', borderRadius: '16px', padding: '1.25rem', marginBottom: '1rem' }}>
          <h1 style={{ fontSize: '1.2rem', fontWeight: 900, color: 'white', marginBottom: '4px' }}>{[pyp?.exam_name, pyp?.year, pyp?.shift].filter(Boolean).join(' • ')}</h1>
          <span style={{ background: 'rgba(255,255,255,0.2)', color: 'white', padding: '3px 10px', borderRadius: '9999px', fontSize: '0.72rem', fontWeight: 700 }}> Previous Year Paper</span>
          {subject && <span style={{ display: 'inline-block', marginTop: '8px', background: 'rgba(255,255,255,0.16)', color: 'white', padding: '4px 10px', borderRadius: '9999px', fontSize: '0.72rem', fontWeight: 700 }}>{subject} · Subject-wise</span>}
        </div>

        <div style={{ background: 'white', borderRadius: '16px', padding: '1.25rem', boxShadow: '0 4px 20px rgba(0,0,0,0.06)', marginBottom: '1rem' }}>
          <h2 style={{ fontWeight: 800, color: '#26075F', fontSize: '0.95rem', marginBottom: '1rem' }}> Instructions</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
            {instructions.replace(/\\n/g, '\n').split('\n').filter(l => l.trim()).map((line, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
                <span style={{ width: '22px', height: '22px', borderRadius: '50%', background: '#cffafe', color: '#0e7490', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.7rem', fontWeight: 700, flexShrink: 0, marginTop: '1px' }}>{i + 1}</span>
                <p style={{ fontSize: '0.85rem', color: '#374151', lineHeight: 1.6 }}>{line}</p>
              </div>
            ))}
          </div>
        </div>



        <label style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', color: '#475569', fontSize: '.76rem', marginBottom: '12px' }}>
          <input type="checkbox" checked={shareLocation} onChange={event => {
          setShareLocation(event.target.checked)
          if (!event.target.checked) { try { sessionStorage.removeItem('sb_analytics_location') } catch {} }
        }} style={{ marginTop: '2px' }} />
          <span>Share my approximate location for analytics (optional). Leave unchecked to start normally.</span>
        </label>

        {locStatus && (
          <div style={{ background: '#dbeafe', color: '#1e40af', padding: '10px', borderRadius: '10px', marginBottom: '1rem', fontSize: '0.82rem', fontWeight: 600, textAlign: 'center' }}>
            {locStatus}
          </div>
        )}

        <button onClick={handleStart} style={{ width: '100%', padding: '16px', borderRadius: '14px', background: 'linear-gradient(135deg, #590981, #F4640B)', color: 'white', border: 'none', fontWeight: 800, fontSize: '1.05rem', cursor: 'pointer', fontFamily: 'Poppins, sans-serif', boxShadow: '0 8px 25px rgba(8,145,178,0.4)' }}>
           Start Paper
        </button>
      </main>
      <Footer />
    </div>
  )
}
