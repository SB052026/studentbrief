'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { PUBLIC_IMAGE_ACCEPT, validatePublicImageFile } from '@/lib/imageUpload'
import { inputStyle, labelStyle, pageTitle } from '@/lib/adminStyles'

const PAGE_EDITORS = [
  { key: 'privacy_policy', label: 'Privacy Policy', path: '/privacy' },
  { key: 'terms_conditions', label: 'Terms & Conditions', path: '/terms' },
  { key: 'contact_us_content', label: 'Contact Us', path: '/contact' },
  { key: 'about_us_content', label: 'About Us', path: '/about' },
  { key: 'refund_policy', label: 'Refund Policy', path: '/refund' },
]

async function sendAction(payload) {
  const response = await fetch('/api/admin/site-content', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  const result = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(result.error || 'Request failed.')
  return result
}

export default function AdminSettingsPage() {
  const [settings, setSettings] = useState({})
  const [socials, setSocials] = useState([])
  const [socialForm, setSocialForm] = useState({ id: '', platformName: '', url: '' })
  const [activeEditor, setActiveEditor] = useState('')
  const [editorValue, setEditorValue] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  async function load() {
    setLoading(true)
    const supabase = createClient()
    const [{ data, error: settingsError }, { data: socialRows, error: socialError }] = await Promise.all([
      supabase.from('site_settings').select('key,value').in('key', ['slogan','logo_url','app_download_link','contact_email','contact_phone','contact_address','privacy_policy','terms_conditions','contact_us_content','about_us_content','refund_policy']),
      supabase.from('social_media_links').select('id,platform_name,url,sort_order').order('sort_order').order('platform_name'),
    ])
    if (settingsError || socialError) setError('Settings could not be loaded. Check admin access and retry.')
    const values = {}
    for (const row of data || []) values[row.key] = row.value
    setSettings(values)
    setSocials(socialRows || [])
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  async function saveSetting(key, value) {
    setBusy(true); setError(''); setMessage('')
    try {
      await sendAction({ action: 'setting.save', key, value, previousLogoUrl: key === 'logo_url' ? settings.logo_url : undefined })
      setSettings(current => ({ ...current, [key]: value }))
      setMessage('Saved.')
      window.dispatchEvent(new Event('studentbrief:settings-updated'))
    } catch (err) { setError(err.message) }
    finally { setBusy(false) }
  }

  async function deleteSetting(key) {
    if (!window.confirm('Permanently delete this setting?')) return
    setBusy(true); setError(''); setMessage('')
    try {
      await sendAction({ action: 'setting.delete', key })
      setSettings(current => { const next = { ...current }; delete next[key]; return next })
      setMessage('Permanently deleted.')
      window.dispatchEvent(new Event('studentbrief:settings-updated'))
    } catch (err) { setError(err.message) }
    finally { setBusy(false) }
  }

  async function uploadLogo(event) {
    const file = event.target.files?.[0]
    if (!file) return
    const validationError = validatePublicImageFile(file)
    if (validationError) { setError(validationError); event.target.value = ''; return }
    setBusy(true); setError(''); setMessage('')
    const supabase = createClient()
    const safeName = file.name.toLowerCase().replace(/[^a-z0-9.-]/g, '-').slice(-80)
    const path = `branding/${Date.now()}-${safeName}`
    const { error: uploadError } = await supabase.storage.from('site-assets').upload(path, file, { upsert: false })
    if (uploadError) {
      setError('Logo upload failed. Check admin storage permissions.')
      setBusy(false); event.target.value = ''; return
    }
    const { data } = supabase.storage.from('site-assets').getPublicUrl(path)
    try {
      await sendAction({ action: 'setting.save', key: 'logo_url', value: data.publicUrl, previousLogoUrl: settings.logo_url })
      setSettings(current => ({ ...current, logo_url: data.publicUrl }))
      setMessage('Logo updated.')
      window.dispatchEvent(new Event('studentbrief:settings-updated'))
    } catch (err) {
      await supabase.storage.from('site-assets').remove([path])
      setError(err.message)
    } finally { setBusy(false); event.target.value = '' }
  }

  async function saveSocial(event) {
    event.preventDefault()
    setBusy(true); setError(''); setMessage('')
    try {
      const result = await sendAction({ action: 'social.save', ...socialForm })
      setSocials(current => [...current.filter(item => item.id !== result.item.id), result.item].sort((a,b) => a.platform_name.localeCompare(b.platform_name)))
      setSocialForm({ id: '', platformName: '', url: '' })
      setMessage('Social link saved.')
    } catch (err) { setError(err.message) }
    finally { setBusy(false) }
  }

  async function deleteSocial(id) {
    if (!window.confirm('Permanently delete this social link?')) return
    setBusy(true); setError('')
    try {
      await sendAction({ action: 'social.delete', id })
      setSocials(current => current.filter(item => item.id !== id))
      setMessage('Social link permanently deleted.')
    } catch (err) { setError(err.message) }
    finally { setBusy(false) }
  }

  if (loading) return <div style={{ padding: '3rem', textAlign: 'center' }}>Loading settings…</div>

  const card = { background: 'white', borderRadius: 14, padding: '1.25rem', marginBottom: '1rem', boxShadow: '0 2px 8px rgba(0,0,0,.05)' }
  const action = { border: 0, borderRadius: 8, padding: '8px 13px', fontWeight: 700, cursor: 'pointer', background: '#1a3c8f', color: 'white' }
  const danger = { ...action, background: '#b91c1c' }

  return <div>
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 18 }}>
      <h1 style={pageTitle}>Site Settings</h1>
      <Link href="/sb-control-7f3c9a2e/panel/settings/seo" style={{ ...action, textDecoration: 'none' }}>Manage Per-Page SEO</Link>
    </div>
    {message && <p role="status" style={{ background: '#dcfce7', color: '#166534', padding: 10, borderRadius: 8 }}>{message}</p>}
    {error && <p role="alert" style={{ background: '#fee2e2', color: '#991b1b', padding: 10, borderRadius: 8 }}>{error}</p>}

    <section style={card}>
      <h2 style={{ color: '#172f68', fontWeight: 800, marginBottom: 12 }}>Branding</h2>
      <label style={labelStyle}>Slogan / Tagline</label>
      <input style={inputStyle} value={settings.slogan || ''} onChange={e => setSettings(p => ({ ...p, slogan: e.target.value }))} placeholder="Enter site slogan" />
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', margin: '8px 0 18px' }}>
        <button style={action} disabled={busy} onClick={() => saveSetting('slogan', settings.slogan || '')}>Save slogan</button>
        <button style={danger} disabled={busy} onClick={() => deleteSetting('slogan')}>Delete slogan</button>
      </div>
      <label style={labelStyle}>Logo image</label>
      <input type="file" accept={PUBLIC_IMAGE_ACCEPT} onChange={uploadLogo} disabled={busy} style={{ ...inputStyle, padding: 8 }} />
      {settings.logo_url && <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginTop: 12 }}>
        <img src={settings.logo_url} alt="Current site logo preview" style={{ width: 'min(180px, 42vw)', height: 72, maxWidth: 180, maxHeight: 72, objectFit: 'contain', objectPosition: 'left center' }} />
        <button style={danger} disabled={busy} onClick={() => deleteSetting('logo_url')}>Delete logo and storage file</button>
      </div>}
      <p style={{ color: '#64748b', fontSize: 12, marginTop: 8 }}>Logo keeps its original aspect ratio and fits the header, footer and mobile preview.</p>
    </section>

    <section style={card}>
      <h2 style={{ color: '#172f68', fontWeight: 800, marginBottom: 12 }}>App download link</h2>
      <label style={labelStyle}>Existing App Link</label>
      <input style={inputStyle} type="url" value={settings.app_download_link || ''} onChange={e => setSettings(p => ({ ...p, app_download_link: e.target.value }))} placeholder="https://…" />
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button style={action} disabled={busy} onClick={() => saveSetting('app_download_link', settings.app_download_link || '')}>Save app link</button>
        <button style={danger} disabled={busy} onClick={() => deleteSetting('app_download_link')}>Delete app link</button>
      </div>
    </section>

    <section style={card}>
      <h2 style={{ color: '#172f68', fontWeight: 800, marginBottom: 12 }}>Contact details</h2>
      {['contact_email', 'contact_phone', 'contact_address'].map(key => <div key={key}>
        <label style={labelStyle}>{key.replace('contact_', '').replace('_', ' ')}</label>
        <input style={inputStyle} value={settings[key] || ''} onChange={e => setSettings(p => ({ ...p, [key]: e.target.value }))} />
        <button style={{ ...action, marginBottom: 14 }} disabled={busy} onClick={() => saveSetting(key, settings[key] || '')}>Save</button>
      </div>)}
    </section>

    <section style={card}>
      <h2 style={{ color: '#172f68', fontWeight: 800, marginBottom: 12 }}>Info & Policy Pages</h2>
      <div style={{ display: 'grid', gap: 9 }}>
        {PAGE_EDITORS.map(page => <div key={page.key} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', padding: 10, border: '1px solid #e2e8f0', borderRadius: 10 }}>
          <div><strong>{page.label}</strong><div style={{ color: '#64748b', fontSize: 12 }}>{page.path}</div></div>
          <button style={action} onClick={() => { setActiveEditor(page.key); setEditorValue(settings[page.key] || '') }}>Edit {page.label}</button>
        </div>)}
      </div>
      {activeEditor && <div style={{ marginTop: 16, paddingTop: 14, borderTop: '1px solid #e2e8f0' }}>
        <h3 style={{ fontWeight: 800, color: '#172f68' }}>{PAGE_EDITORS.find(page => page.key === activeEditor)?.label} editor</h3>
        <textarea style={{ ...inputStyle, minHeight: 240, resize: 'vertical' }} value={editorValue} onChange={e => setEditorValue(e.target.value)} />
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button style={action} disabled={busy} onClick={async () => { await saveSetting(activeEditor, editorValue); setSettings(p => ({ ...p, [activeEditor]: editorValue })) }}>Save page</button>
          <button style={danger} disabled={busy} onClick={async () => { await deleteSetting(activeEditor); setEditorValue(''); setActiveEditor('') }}>Permanently delete page content</button>
          <button style={{ ...action, background: '#64748b' }} onClick={() => setActiveEditor('')}>Close editor</button>
        </div>
      </div>}
    </section>

    <section style={card}>
      <h2 style={{ color: '#172f68', fontWeight: 800, marginBottom: 12 }}>Social media links</h2>
      <form onSubmit={saveSocial}>
        <label style={labelStyle}>Platform name</label>
        <input style={inputStyle} required maxLength={60} value={socialForm.platformName} onChange={e => setSocialForm(p => ({ ...p, platformName: e.target.value }))} placeholder="Instagram, YouTube, LinkedIn…" />
        <label style={labelStyle}>HTTPS URL</label>
        <input style={inputStyle} type="url" required pattern="https://.+" value={socialForm.url} onChange={e => setSocialForm(p => ({ ...p, url: e.target.value }))} placeholder="https://…" />
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button style={action} type="submit" disabled={busy}>{socialForm.id ? 'Update social link' : 'Add social link'}</button>
          {socialForm.id && <button style={{ ...action, background: '#64748b' }} type="button" onClick={() => setSocialForm({ id: '', platformName: '', url: '' })}>Cancel edit</button>}
        </div>
      </form>
      <div style={{ display: 'grid', gap: 8, marginTop: 16 }}>
        {socials.map(item => <div key={item.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', border: '1px solid #e2e8f0', borderRadius: 9, padding: 10 }}>
          <div style={{ minWidth: 0 }}><strong>{item.platform_name}</strong><div style={{ fontSize: 12, color: '#64748b', overflowWrap: 'anywhere' }}>{item.url}</div></div>
          <div style={{ display: 'flex', gap: 7 }}>
            <button style={action} onClick={() => setSocialForm({ id: item.id, platformName: item.platform_name, url: item.url })}>Edit</button>
            <button style={danger} disabled={busy} onClick={() => deleteSocial(item.id)}>Delete</button>
          </div>
        </div>)}
        {!socials.length && <p style={{ color: '#64748b', fontSize: 13 }}>No social links yet.</p>}
      </div>
    </section>
  </div>
}
