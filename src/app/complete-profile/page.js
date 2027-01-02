'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import StateDistrictFields from '@/components/StateDistrictFields'
import indiaLocations from '@/data/india-states-districts.json'
import NewtonCradle from '@/components/ui/NewtonCradle'

const initialForm = { name: '', mobile: '', dob: '', age: '', education: '', state: '', district: '', district_other: '', interested_jobs: '' }
const EDUCATION_OPTIONS = ['8th Class', '9th Class', '10th Class', '11th Class', '12th Class', 'Diploma', 'Undergraduate', 'Graduation', 'Postgraduate', 'Masters']

function getAgeFromDob(value) {
  if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(value || '')) return ''
  const [year, month, day] = value.split('-').map(Number)
  const birth = new Date(year, month - 1, day)
  if (birth.getFullYear() !== year || birth.getMonth() !== month - 1 || birth.getDate() !== day) return ''
  const today = new Date()
  let age = today.getFullYear() - year
  if (today.getMonth() < month - 1 || (today.getMonth() === month - 1 && today.getDate() < day)) age -= 1
  return age
}

function localDateString(date = new Date()) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export default function CompleteProfilePage() {
  const router = useRouter()
  const requestedNext = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('next') === '/live-test' ? '/live-test' : '/dashboard'
  const [form, setForm] = useState(initialForm)
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [examCategories, setExamCategories] = useState([])
  const [categoriesLoading, setCategoriesLoading] = useState(true)
  const [retryKey, setRetryKey] = useState(0)

  useEffect(() => {
    let active = true
    async function loadCategories() {
      try {
        const supabase = createClient()
        const { data, error: categoriesError } = await supabase.from('job_categories').select('name').order('name')
        if (!categoriesError && active) {
          setExamCategories((data || []).map(item => String(item.name || '').trim()).filter(Boolean))
        }
      } catch {
        // Categories are optional; profile registration must remain available.
      } finally {
        if (active) setCategoriesLoading(false)
      }
    }
    loadCategories()
    return () => { active = false }
  }, [])

  useEffect(() => {
    let active = true
    let redirectingToLogin = false
    async function load() {
      try {
        setLoading(true)
        setError('')
        // The server profile endpoint is the single auth authority. It reads
        // Supabase SSR cookies and validates the identity with auth.getUser().
        // Do not gate this request on a separate browser-side session snapshot.
        const response = await fetch('/api/auth/student-profile', { method: 'GET', cache: 'no-store', credentials: 'same-origin' })
        const result = await response.json().catch(() => ({}))
        if (!response.ok || !result?.ok || !result.user?.id) {
          if (response.status === 401) {
            // A hard navigation guarantees that a genuinely unauthenticated
            // visitor leaves this page instead of rendering the null-user wall.
            redirectingToLogin = true
            window.location.replace('/login?error=session-expired')
            return
          }
          throw new Error(result?.error || 'PROFILE_LOAD_FAILED')
        }
        const authUser = result.user
        const existing = result.profile
        const forceRegistration = new URLSearchParams(window.location.search).get('flow') === 'register'
        if (!forceRegistration && existing?.role === 'student' && ['name','mobile','dob','education','state','district'].every(k => String(existing[k] ?? '').trim())) {
          router.replace(requestedNext)
          return
        }
        if (active && existing) {
          const stateEntry = indiaLocations.states.find((item) => item.name === existing.state)
          const savedDistrict = String(existing.district || '')
          const districtExists = stateEntry?.districts.includes(savedDistrict) && savedDistrict !== 'Other'
          setForm({
            ...initialForm,
            ...existing,
            dob: existing.dob || '',
            age: existing.age ? String(existing.age) : '',
            district: districtExists ? savedDistrict : (savedDistrict ? 'Other' : ''),
            district_other: districtExists ? '' : savedDistrict,
          })
        } else if (active) {
          setForm(prev => ({ ...prev, name: authUser.name || '', }))
        }
        if (active) setUser(authUser)
      } catch {
        if (active) setError('Profile check नहीं हो पाई। Internet connection जाँचकर दोबारा कोशिश करें।')
      } finally {
        // Keep the loading state while the browser performs the login redirect.
        if (active && !redirectingToLogin) setLoading(false)
      }
    }
    load()
    return () => { active = false }
  }, [router, retryKey])

  function update(field, value) {
    setForm(prev => ({ ...prev, [field]: value }))
  }

  function updateState(value) {
    setForm(prev => ({ ...prev, state: value, district: '', district_other: '' }))
  }

  async function submit(event) {
    event.preventDefault()
    if (saving || !user) return

    const mobile = form.mobile.trim()
    const email = String(user.email || '').trim().toLowerCase()
    const dob = form.dob
    const age = getAgeFromDob(dob)
    if (!/^[6-9][0-9]{9}$/.test(mobile)) {
      setError('सही 10 अंकों का भारतीय mobile number डालें।')
      return
    }
    if (!email || email.length > 254) {
      setError('Google account email उपलब्ध नहीं है।')
      return
    }
    if (!dob || !Number.isInteger(age) || age < 13 || age > 100 || dob > localDateString()) {
      setError('सही Date of Birth चुनें। उम्र 13 से 100 वर्ष के बीच होनी चाहिए।')
      return
    }
    if (!EDUCATION_OPTIONS.includes(form.education)) {
      setError('Education qualification चुनें।')
      return
    }

    const payload = {
      id: user.id,
      name: form.name.trim().slice(0, 100),
      email,
      mobile,
      dob,
      age,
      education: form.education,
      state: form.state.trim().slice(0, 100),
      district: (form.district === 'Other' ? form.district_other : form.district).trim().slice(0, 100),
      interested_jobs: form.interested_jobs.trim().slice(0, 500),
      role: 'student',
    }
    if (Object.entries(payload).some(([key, value]) => ['name','mobile','education','state','district'].includes(key) && !String(value).trim())) {
      setError('सभी जरूरी fields भरें।')
      return
    }

    setSaving(true)
    setError('')
    try {
      const response = await fetch('/api/auth/student-profile', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: payload.name,
          mobile: payload.mobile,
          dob: payload.dob,
          education: payload.education,
          state: payload.state,
          district: payload.district,
          interested_jobs: payload.interested_jobs,
        }),
      })
      const result = await response.json().catch(() => ({}))
      if (!response.ok || !result?.ok) {
        if (response.status === 401) {
          window.location.replace('/login?error=session-expired')
          return
        }
        throw new Error(result?.error || 'PROFILE_SAVE_FAILED')
      }
      window.location.replace(requestedNext)
    } catch {
      setError('Profile save नहीं हुई। कृपया फिर कोशिश करें।')
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <main className="sb-student-entry" style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: '#F8F9FA' }}><NewtonCradle label="Checking student profile" /></main>
  if (!user) return <main className="sb-student-entry" style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 20, color: '#495057', fontFamily: 'var(--font-poppins), Poppins, sans-serif' }}><section style={{ width: '100%', maxWidth: 420, padding: 24, background: '#fff', border: '1px solid #CED4DA', borderRadius: 14 }}><h1 style={{ marginTop: 0, color: '#212529', fontSize: 21 }}>Profile check पूरी नहीं हुई</h1><p role="alert" style={{ color: '#b91c1c', fontSize: 14, lineHeight: 1.6 }}>{error || 'आपका verified session उपलब्ध नहीं है।'}</p><button type="button" onClick={() => setRetryKey(value => value + 1)} style={{ width: '100%', padding: 12, border: 0, borderRadius: 8, background: '#26075F', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>Retry</button><p style={{ marginBottom: 0, textAlign: 'center' }}><a href="/login" style={{ color: '#26075F' }}>Back to student login</a></p></section></main>

  const inputStyle = { width: '100%', padding: '12px', border: '1px solid #CED4DA', borderRadius: 9, fontSize: 14, boxSizing: 'border-box', color: '#0f172a', background: '#fff' }
  const labelStyle = { display: 'block', marginBottom: 6, color: '#334155', fontSize: 13, fontWeight: 700 }

  return (
    <main className="sb-student-entry" style={{ minHeight: '100vh', padding: '32px 16px', background: '#F8F9FA', fontFamily: 'var(--font-poppins), Poppins, sans-serif' }}>
      <form onSubmit={submit} style={{ maxWidth: 620, margin: '0 auto', padding: 26, background: '#fff', border: '1px solid #E8DFF0', borderRadius: 16 }}>
        <h1 style={{ margin: 0, color: '#26075F', fontSize: 26 }}>Complete your student profile</h1>
        <p style={{ color: '#6C757D', fontSize: 14, lineHeight: 1.6 }}>Dashboard खोलने से पहले ये जानकारी भरें। आपका verified account email: {user?.email}</p>
        {error && <p role="alert" style={{ padding: 10, borderRadius: 8, background: '#fef2f2', color: '#b91c1c', fontSize: 13 }}>{error}</p>}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', gap: 14 }}>
          <label><span style={labelStyle}>Full name *</span><input required maxLength={100} autoComplete="name" style={inputStyle} value={form.name} onChange={e => update('name', e.target.value)} /></label>
          <label><span style={labelStyle}>Mobile number *</span><input required type="tel" inputMode="numeric" maxLength={10} minLength={10} pattern="[6-9][0-9]{9}" autoComplete="tel-national" style={inputStyle} value={form.mobile} onChange={e => update('mobile', e.target.value)} /></label>
          <label><span style={labelStyle}>Email *</span><input required type="email" readOnly value={user?.email || ''} style={{ ...inputStyle, background: '#E9ECEF' }} /></label>
          <label><span style={labelStyle}>Date of Birth *</span><input required type="date" min="1927-01-01" max={localDateString()} style={inputStyle} value={form.dob} onChange={e => update('dob', e.target.value)} /></label>
          <label><span style={labelStyle}>Age (calculated) *</span><input required type="number" min="13" max="100" readOnly style={{ ...inputStyle, background: '#f8fafc' }} value={getAgeFromDob(form.dob)} /></label>
          <label><span style={labelStyle}>Education qualification *</span><select required style={inputStyle} value={form.education} onChange={e => update('education', e.target.value)}><option value="">Select qualification</option>{EDUCATION_OPTIONS.map(option => <option key={option} value={option}>{option}</option>)}</select></label>
          <StateDistrictFields state={form.state} district={form.district} otherDistrict={form.district_other} onStateChange={updateState} onDistrictChange={value => update('district', value)} onOtherDistrictChange={value => update('district_other', value)} inputStyle={inputStyle} labelStyle={{ display: 'block', marginBottom: 6, color: '#334155', fontSize: 13, fontWeight: 700 }} />
        </div>
        <label style={{ display: 'block', marginTop: 14 }}><span style={labelStyle}>Interested Exams</span><select style={inputStyle} value={form.interested_jobs} onChange={e => update('interested_jobs', e.target.value)} aria-describedby="interested-exams-help"><option value="">{categoriesLoading ? 'Loading exam categories…' : examCategories.length ? 'Select interested exam (optional)' : 'No exam categories available'}</option>{form.interested_jobs && !examCategories.includes(form.interested_jobs) && <option value={form.interested_jobs}>Previously saved: {form.interested_jobs}</option>}{examCategories.map(name => <option key={name} value={name}>{name}</option>)}</select><span id="interested-exams-help" style={{ display: 'block', marginTop: 5, color: '#64748b', fontSize: 12 }}>{categoriesLoading ? 'Exam categories load हो रही हैं।' : examCategories.length ? 'Options Admin Exam Categories से live आते हैं।' : 'Categories अभी उपलब्ध नहीं हैं। आप बिना चुने भी registration कर सकते हैं।'}</span></label>
        <button disabled={saving} type="submit" style={{ width: '100%', marginTop: 20, padding: 14, border: 0, borderRadius: 9, background: saving ? '#94a3b8' : '#26075F', color: '#fff', fontWeight: 800, fontSize: 15, cursor: saving ? 'wait' : 'pointer' }}>{saving ? 'Saving…' : 'Save profile and continue'}</button>
      </form>
    </main>
  )
}
