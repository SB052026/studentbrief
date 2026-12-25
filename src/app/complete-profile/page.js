'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

const initialForm = { name: '', mobile: '', age: '', education: '', state: '', district: '', interested_jobs: '' }

export default function CompleteProfilePage() {
  const router = useRouter()
  const [form, setForm] = useState(initialForm)
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    async function load() {
      const supabase = createClient()
      const { data: { user: authUser }, error: authError } = await supabase.auth.getUser()
      if (authError || !authUser) {
        router.replace('/login')
        return
      }
      const { data: existing, error: profileError } = await supabase.from('users')
        .select('name,mobile,age,education,state,district,interested_jobs')
        .eq('id', authUser.id).maybeSingle()
      if (profileError) {
        if (active) setError('Profile load नहीं हो पाई। दोबारा कोशिश करें।')
      } else if (existing && ['name','mobile','age','education','state','district','interested_jobs'].every(k => String(existing[k] ?? '').trim())) {
        router.replace('/dashboard/mock-test')
        return
      } else if (active && existing) {
        setForm({ ...initialForm, ...existing, age: existing.age ? String(existing.age) : '' })
      } else if (active) {
        setForm(prev => ({ ...prev, name: authUser.user_metadata?.full_name || authUser.user_metadata?.name || '', }))
      }
      if (active) {
        setUser(authUser)
        setLoading(false)
      }
    }
    load()
    return () => { active = false }
  }, [router])

  function update(field, value) {
    setForm(prev => ({ ...prev, [field]: value }))
  }

  async function submit(event) {
    event.preventDefault()
    if (saving || !user) return
    const mobile = form.mobile.replace(/[\s-]/g, '')
    const age = Number(form.age)
    if (!/^(?:\+91)?[6-9]\d{9}$/.test(mobile)) {
      setError('सही 10 अंकों का भारतीय mobile number डालें।')
      return
    }
    if (!Number.isInteger(age) || age < 13 || age > 100) {
      setError('Age 13 से 100 के बीच होनी चाहिए।')
      return
    }
    const payload = {
      id: user.id,
      name: form.name.trim().slice(0, 100),
      email: user.email,
      mobile,
      age,
      education: form.education.trim().slice(0, 100),
      state: form.state.trim().slice(0, 100),
      district: form.district.trim().slice(0, 100),
      interested_jobs: form.interested_jobs.trim().slice(0, 500),
      role: 'student',
    }
    if (Object.entries(payload).some(([key, value]) => ['name','mobile','education','state','district','interested_jobs'].includes(key) && !String(value).trim())) {
      setError('सभी जरूरी fields भरें।')
      return
    }
    setSaving(true)
    setError('')
    try {
      const supabase = createClient()
      const { data: existing, error: lookupError } = await supabase.from('users').select('id').eq('id', user.id).maybeSingle()
      if (lookupError) throw lookupError
      const query = existing
        ? supabase.from('users').update({ name: payload.name, email: payload.email, mobile: payload.mobile, age: payload.age, education: payload.education, state: payload.state, district: payload.district, interested_jobs: payload.interested_jobs }).eq('id', user.id)
        : supabase.from('users').insert(payload)
      const { error: saveError } = await query
      if (saveError) throw saveError
      router.replace('/dashboard/mock-test')
      router.refresh()
    } catch (err) {
      console.error('Profile save failed:', err)
      setError('Profile save नहीं हुई। कृपया फिर कोशिश करें।')
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', color: '#172f68' }}>Profile जाँची जा रही है…</main>

  const inputStyle = { width: '100%', padding: '12px', border: '1px solid #cbd5e1', borderRadius: 9, fontSize: 14, boxSizing: 'border-box', color: '#0f172a', background: '#fff' }
  const labelStyle = { display: 'block', marginBottom: 6, color: '#334155', fontSize: 13, fontWeight: 700 }

  return (
    <main style={{ minHeight: '100vh', padding: '32px 16px', background: '#f1f5f9', fontFamily: 'Arial, sans-serif' }}>
      <form onSubmit={submit} style={{ maxWidth: 620, margin: '0 auto', padding: 26, background: '#fff', border: '1px solid #e2e8f0', borderRadius: 16 }}>
        <h1 style={{ margin: 0, color: '#172f68', fontSize: 26 }}>Complete your student profile</h1>
        <p style={{ color: '#64748b', fontSize: 14, lineHeight: 1.6 }}>Dashboard खोलने से पहले ये जानकारी भरें। आपका Google account email: {user?.email}</p>
        {error && <p role="alert" style={{ padding: 10, borderRadius: 8, background: '#fef2f2', color: '#b91c1c', fontSize: 13 }}>{error}</p>}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', gap: 14 }}>
          <label><span style={labelStyle}>Full name *</span><input required maxLength={100} autoComplete="name" style={inputStyle} value={form.name} onChange={e => update('name', e.target.value)} /></label>
          <label><span style={labelStyle}>Mobile number *</span><input required inputMode="tel" maxLength={14} autoComplete="tel" style={inputStyle} value={form.mobile} onChange={e => update('mobile', e.target.value)} /></label>
          <label><span style={labelStyle}>Age *</span><input required type="number" min="13" max="100" style={inputStyle} value={form.age} onChange={e => update('age', e.target.value)} /></label>
          <label><span style={labelStyle}>Education qualification *</span><input required maxLength={100} style={inputStyle} placeholder="12th, Graduation, etc." value={form.education} onChange={e => update('education', e.target.value)} /></label>
          <label><span style={labelStyle}>State *</span><input required maxLength={100} autoComplete="address-level1" style={inputStyle} value={form.state} onChange={e => update('state', e.target.value)} /></label>
          <label><span style={labelStyle}>District *</span><input required maxLength={100} autoComplete="address-level2" style={inputStyle} value={form.district} onChange={e => update('district', e.target.value)} /></label>
        </div>
        <label style={{ display: 'block', marginTop: 14 }}><span style={labelStyle}>Interested exams / jobs *</span><textarea required maxLength={500} rows={3} style={{ ...inputStyle, resize: 'vertical' }} placeholder="SSC, Railway, Banking..." value={form.interested_jobs} onChange={e => update('interested_jobs', e.target.value)} /></label>
        <button disabled={saving} type="submit" style={{ width: '100%', marginTop: 20, padding: 14, border: 0, borderRadius: 9, background: saving ? '#94a3b8' : '#172f68', color: '#fff', fontWeight: 800, fontSize: 15, cursor: saving ? 'wait' : 'pointer' }}>{saving ? 'Saving…' : 'Save profile and continue'}</button>
      </form>
    </main>
  )
}
