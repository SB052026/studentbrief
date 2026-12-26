'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { inputStyle, labelStyle, pageTitle, btnPrimary, btnSecondary } from '@/lib/adminStyles'

function toLocalDateTime(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}

export default function AdminLiveTestSchedulePage() {
  const [form, setForm] = useState({ start_at: '', duration_minutes: '90', is_enabled: false })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')

  async function fetchSchedule() {
    const { data, error } = await createClient()
      .from('live_test_schedule')
      .select('start_at,duration_minutes,is_enabled')
      .eq('id', 1)
      .maybeSingle()

    if (error) setMessage('Schedule load nahi hua: ' + error.message)
    if (data) {
      setForm({
        start_at: toLocalDateTime(data.start_at),
        duration_minutes: String(data.duration_minutes || 90),
        is_enabled: Boolean(data.is_enabled),
      })
    }
    setLoading(false)
  }

  useEffect(() => { fetchSchedule() }, [])

  async function handleSave() {
    const duration = Number.parseInt(form.duration_minutes, 10)
    const startDate = new Date(form.start_at)
    if (!form.start_at || Number.isNaN(startDate.getTime())) {
      setMessage('Test ki start date aur time set karein.')
      return
    }
    if (!Number.isInteger(duration) || duration < 1 || duration > 600) {
      setMessage('Duration 1 se 600 minutes ke beech honi chahiye.')
      return
    }

    setSaving(true)
    setMessage('')
    const { error } = await createClient()
      .from('live_test_schedule')
      .upsert({
        id: 1,
        start_at: startDate.toISOString(),
        duration_minutes: duration,
        is_enabled: form.is_enabled,
        updated_at: new Date().toISOString(),
      }, { onConflict: 'id' })

    setSaving(false)
    setMessage(error ? 'Save failed: ' + error.message : 'Live Test schedule saved.')
  }

  if (loading) return <div style={{ padding: 24, color: '#64748b' }}>Loading schedule...</div>

  return (
    <div style={{ maxWidth: 720 }}>
      <h1 style={pageTitle}>⏱️ Live Test Schedule</h1>
      <p style={{ color: '#64748b', fontSize: 13, marginBottom: 18 }}>
        Start time aur duration yahan set honge. Schedule enabled hone par students ko waiting-room countdown dikhega.
      </p>

      <section style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 12, padding: 18 }}>
        <label style={labelStyle}>Test Start Date & Time</label>
        <input
          style={inputStyle}
          type="datetime-local"
          step="60"
          value={form.start_at}
          onChange={event => setForm(previous => ({ ...previous, start_at: event.target.value }))}
        />

        <label style={labelStyle}>Test Duration (Minutes)</label>
        <input
          style={inputStyle}
          type="number"
          min="1"
          max="600"
          step="1"
          value={form.duration_minutes}
          onChange={event => setForm(previous => ({ ...previous, duration_minutes: event.target.value }))}
        />

        <label style={{ display: 'flex', alignItems: 'center', gap: 10, color: '#1e293b', fontWeight: 700, fontSize: 13, margin: '14px 0' }}>
          <input
            type="checkbox"
            checked={form.is_enabled}
            onChange={event => setForm(previous => ({ ...previous, is_enabled: event.target.checked }))}
          />
          Enable this Live Test schedule
        </label>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button onClick={handleSave} disabled={saving} style={btnPrimary}>{saving ? 'Saving...' : 'Save Schedule'}</button>
          <button onClick={fetchSchedule} disabled={saving} style={btnSecondary}>Reload</button>
        </div>
        {message && <p role="status" style={{ color: message.includes('failed') || message.includes('nahi') ? '#b91c1c' : '#166534', fontSize: 13, marginTop: 14 }}>{message}</p>}
      </section>
    </div>
  )
}
