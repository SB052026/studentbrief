'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { inputStyle, labelStyle, pageTitle } from '@/lib/adminStyles'

async function sendAction(payload) {
  const response = await fetch('/api/admin/site-content', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
  })
  const result = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(result.error || 'Request failed.')
  return result
}

export default function AdminSeoPage() {
  const [entries, setEntries] = useState([])
  const [form, setForm] = useState({ routePath: '/', metaTitle: '', metaDescription: '', keywords: '' })
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  async function load() {
    setLoading(true)
    setError('')
    try {
      const { data, error: queryError } = await createClient().from('page_seo').select('*').order('route_path')
      if (queryError) throw queryError
      setEntries(data || [])
    } catch (loadError) {
      setError(loadError?.message || 'Could not load SEO entries.')
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => { load() }, [])

  async function save(event) {
    event.preventDefault()
    setBusy(true); setError(''); setMessage('')
    try {
      await sendAction({ action: 'seo.save', ...form })
      setMessage('SEO saved.')
      setForm({ routePath: '/', metaTitle: '', metaDescription: '', keywords: '' })
      await load()
    } catch (err) { setError(err.message) }
    finally { setBusy(false) }
  }

  async function remove(routePath) {
    if (!window.confirm(`Permanently delete SEO for ${routePath}?`)) return
    setBusy(true); setError('')
    try {
      await sendAction({ action: 'seo.delete', routePath })
      setEntries(current => current.filter(entry => entry.route_path !== routePath))
      setMessage('SEO entry permanently deleted.')
    } catch (err) { setError(err.message) }
    finally { setBusy(false) }
  }

  const button = { border: 0, borderRadius: 8, padding: '8px 13px', fontWeight: 700, cursor: 'pointer', background: '#1a3c8f', color: 'white' }
  if (loading) return <p>Loading SEO entries…</p>

  return <div>
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
      <h1 style={pageTitle}>Per-Page SEO Management</h1>
      <Link href="/sb-control-7f3c9a2e/panel/settings" style={{ ...button, textDecoration: 'none' }}>Back to Settings</Link>
    </div>
    <p style={{ color: '#64748b', fontSize: 13, margin: '8px 0 16px' }}>Use exact paths such as /about or dynamic patterns such as /jobs-explorer/[id]. Each saved entry overrides the matching page metadata.</p>
    {error && <p role="alert" style={{ color: '#991b1b', background: '#fee2e2', padding: 10, borderRadius: 8 }}>{error}</p>}
    {message && <p role="status" style={{ color: '#166534', background: '#dcfce7', padding: 10, borderRadius: 8 }}>{message}</p>}
    <form onSubmit={save} style={{ background: 'white', borderRadius: 12, padding: 18, margin: '16px 0', boxShadow: '0 2px 8px rgba(0,0,0,.05)' }}>
      <label style={labelStyle}>Page route</label>
      <input style={inputStyle} required value={form.routePath} onChange={e => setForm(p => ({ ...p, routePath: e.target.value }))} placeholder="/about" />
      <label style={labelStyle}>Meta title</label>
      <input style={inputStyle} maxLength={200} value={form.metaTitle} onChange={e => setForm(p => ({ ...p, metaTitle: e.target.value }))} />
      <label style={labelStyle}>Meta description</label>
      <textarea style={{ ...inputStyle, minHeight: 90 }} maxLength={500} value={form.metaDescription} onChange={e => setForm(p => ({ ...p, metaDescription: e.target.value }))} />
      <label style={labelStyle}>Keywords</label>
      <input style={inputStyle} maxLength={1000} value={form.keywords} onChange={e => setForm(p => ({ ...p, keywords: e.target.value }))} placeholder="comma, separated, keywords" />
      <button style={button} disabled={busy} type="submit">Add / Update SEO</button>
    </form>
    <div style={{ display: 'grid', gap: 10 }}>
      {entries.map(entry => <article key={entry.route_path} style={{ background: 'white', borderRadius: 10, padding: 14, border: '1px solid #e2e8f0' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <strong>{entry.route_path}</strong>
          <div style={{ display: 'flex', gap: 8 }}>
            <button style={button} onClick={() => setForm({ routePath: entry.route_path, metaTitle: entry.meta_title || '', metaDescription: entry.meta_description || '', keywords: entry.keywords || '' })}>Edit</button>
            <button style={{ ...button, background: '#b91c1c' }} disabled={busy} onClick={() => remove(entry.route_path)}>Delete</button>
          </div>
        </div>
        <p style={{ margin: '6px 0 0', color: '#475569', fontSize: 13 }}>{entry.meta_title || 'No title'} · {entry.meta_description || 'No description'}</p>
      </article>)}
      {!entries.length && <p style={{ color: '#64748b' }}>No per-page SEO entries have been created.</p>}
    </div>
  </div>
}
