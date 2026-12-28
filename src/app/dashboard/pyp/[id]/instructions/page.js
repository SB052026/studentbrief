'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { submitPublicEvent } from '@/lib/submitPublicEvent'
import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'

export default function PYPInstructionsPage({ params, searchParams }) {
  const [pyp, setPyp] = useState(null)
  const [examSlug, setExamSlug] = useState(null)
  const [subject, setSubject] = useState(null)
  const [backHref, setBackHref] = useState('/dashboard/pyp')
  const [instructions, setInstructions] = useState('')
  const [loading, setLoading] = useState(true)
  const [locStatus, setLocStatus] = useState('')

  useEffect(() => {
    async function fetchData() {
      const [resolvedParams, resolvedSearchParams] = await Promise.all([params, searchParams || Promise.resolve({})])
      const { id } = resolvedParams
      const selectedExamSlug = resolvedSearchParams.exam || null
      const selectedSubject = typeof resolvedSearchParams.subject === 'string' ? resolvedSearchParams.subject.trim() : null
      const requestedBack = resolvedSearchParams.back
      const safeBack = typeof requestedBack === 'string' && requestedBack.startsWith('/pyqs/') && !requestedBack.startsWith('//') && !requestedBack.includes('\\')
        ? requestedBack
        : '/dashboard/pyp'
      setExamSlug(selectedExamSlug)
      setSubject(selectedSubject || null)
      setBackHref(safeBack)
      const supabase = createClient()
      const [{ data: pypData }, { data: instrData }] = await Promise.all([
        (() => { let query = supabase.from('pyp').select('*').eq('id', id); if (selectedExamSlug) query = query.eq('exam_slug', selectedExamSlug); return query.single() })(),
        supabase.from('site_settings').select('value').eq('key', 'pyp_instructions').single(),
      ])
      let questionCount = null
      if (selectedSubject) {
        const countParams = new URLSearchParams({ paperId: id, subject: selectedSubject, countOnly: 'true' })
        const response = await fetch(`/api/guest-practice/questions?${countParams.toString()}`, { cache: 'no-store' })
        const payload = await response.json().catch(() => ({}))
        if (response.ok && payload.ok) questionCount = payload.count
      } else {
        const { count } = await supabase.from('guest_pyp_questions').select('id', { count: 'exact', head: true }).eq('pyp_id', id)
        questionCount = count
      }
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
      if (!navigator.geolocation) {
        resolve({ lat: null, lng: null, name: 'Not supported' })
        return
      }
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          const lat = pos.coords.latitude
          const lng = pos.coords.longitude
          try {
            const res = await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json`)
            const data = await res.json()
            resolve({ lat, lng, name: data.display_name || `${lat},${lng}` })
          } catch {
            resolve({ lat, lng, name: `${lat},${lng}` })
          }
        },
        () => resolve({ lat: null, lng: null, name: 'Denied' }),
        { timeout: 5000 }
      )
    })
  }

  function getDevice() {
    const ua = navigator.userAgent
    if (/Android/i.test(ua)) return 'Android'
    if (/iPhone|iPad/i.test(ua)) return 'iOS'
    if (/Windows/i.test(ua)) return 'Windows'
    if (/Mac/i.test(ua)) return 'MacOS'
    return 'Unknown'
  }

  async function handleStart() {
    const { id } = await params
    setLocStatus(' Location verify ho rahi hai...')
    const location = await getLocation()
    const device = getDevice()
    await submitPublicEvent('user_activity', {
      test_id: id,
      test_type: 'pyp',
      test_title: pyp?.exam_name,
      location_lat: location.lat,
      location_lng: location.lng,
      location_name: location.name,
      device,
    })
    setLocStatus('')
    const query = new URLSearchParams()
    if (examSlug) query.set('exam', examSlug)
    if (subject) query.set('subject', subject)
    if (backHref.startsWith('/pyqs/')) query.set('back', backHref)
    const suffix = query.toString()
    const practiceUrl = `/dashboard/pyp/${encodeURIComponent(id)}/practice${suffix ? `?${suffix}` : ''}`
    window.location.assign(practiceUrl)
  }

  if (!loading && !pyp) return <div className="page-wrapper"><Navbar /><main className="sb-page-container"><h1>Previous year paper not available for this exam.</h1></main><Footer /></div>

  if (loading) return (
    <div className="page-wrapper">
      <Navbar />
      <div style={{ textAlign: 'center', padding: '3rem' }}><div className="loader" style={{ margin: '0 auto' }}></div></div>
      <Footer />
    </div>
  )

  return (
    <div className="page-wrapper">
      <Navbar />
      <main className="sb-assessment-instructions" style={{ flex: 1, maxWidth: '700px', margin: '0 auto', width: '100%', padding: '1.5rem 1rem' }}>
        <div style={{ background: 'linear-gradient(135deg, #590981, #F4640B)', borderRadius: '16px', padding: '1.25rem', marginBottom: '1rem' }}>
          <h1 style={{ fontSize: '1.2rem', fontWeight: 900, color: 'white', marginBottom: '4px' }}>{pyp?.exam_name}{pyp?.year ? ` · ${pyp.year}` : ''}</h1>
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
