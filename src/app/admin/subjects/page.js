'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { inputStyle, labelStyle, btnPrimary, btnSecondary, btnEdit, btnDelete, pageTitle, emptyState } from '@/lib/adminStyles'

export default function AdminSubjectsPage() {
  const [subjects, setSubjects] = useState([])
  const [topics, setTopics] = useState([])
  const [sections, setSections] = useState([])
  const [subsections, setSubsections] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [activeTab, setActiveTab] = useState('subjects')
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [editId, setEditId] = useState(null)
  const [form, setForm] = useState({ name: '', icon: '', color: '#1a3c8f', subject_id: '', topic_id: '', section_id: '' })

  async function fetchAll() {
    setLoading(true)
    setLoadError('')
    try {
      const supabase = createClient()
      const results = await Promise.all([
        supabase.from('mock_subjects').select('*').order('name'),
        supabase.from('mock_topics').select('*, mock_subjects(name)').order('name'),
        supabase.from('mock_sections').select('*, mock_topics(name)').order('name'),
        supabase.from('mock_subsections').select('*, mock_sections(name)').order('name'),
      ])
      const failed = results.find(result => result.error)
      if (failed) throw failed.error
      const [s, t, sec, sub] = results.map(result => result.data)
      setSubjects(s || [])
      setTopics(t || [])
      setSections(sec || [])
      setSubsections(sub || [])
    } catch (error) {
      setLoadError(error?.message || 'Subjects data load nahi ho paya.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchAll() }, [])

  function resetForm() {
    setForm({ name: '', icon: '', color: '#1a3c8f', subject_id: '', topic_id: '', section_id: '' })
    setEditId(null)
    setShowForm(false)
  }

  async function handleSave() {
    if (!form.name.trim()) return alert('Name zaroori hai!')
    if (activeTab === 'topics' && !form.subject_id) return alert('Topic ke liye subject select karein.')
    setSaving(true)
    const supabase = createClient()
    const d = activeTab === 'subjects'
      ? { name: form.name.trim(), icon: form.icon || '', color: form.color }
      : { name: form.name.trim(), icon: form.icon || '', subject_id: form.subject_id }
    const result = editId
      ? await supabase.from(tableMap[activeTab]).update(d).eq('id', editId)
      : await supabase.from(tableMap[activeTab]).insert(d)
    if (result.error) alert('Save failed: ' + result.error.message)
    else { await fetchAll(); resetForm() }
    setSaving(false)
  }

  async function handleDelete(table, id) {
    if (!confirm('Delete karna chahte hain?')) return
    await createClient().from(table).delete().eq('id', id)
    await fetchAll()
  }

  function handleEdit(item) {
    setForm({ name: item.name || '', icon: item.icon || '', color: item.color || '#1a3c8f', subject_id: item.subject_id || '', topic_id: item.topic_id || '', section_id: item.section_id || '' })
    setEditId(item.id)
    setShowForm(true)
  }

  const tabs = [
    { key: 'subjects', label: 'Subjects' },
    { key: 'topics', label: 'Topics' },
  ]

  const tableMap = { subjects: 'mock_subjects', topics: 'mock_topics' }
  const currentData = activeTab === 'subjects' ? subjects : topics

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
        <h1 style={pageTitle}>Subjects</h1>
        <button onClick={() => { resetForm(); setShowForm(true) }} style={{ background: '#f97316', color: 'white', border: 'none', padding: '8px 16px', borderRadius: '10px', cursor: 'pointer', fontSize: '0.8rem', fontWeight: 700, fontFamily: 'Poppins, sans-serif' }}>+ New</button>
      </div>

      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
        {tabs.map(tab => (
          <button key={tab.key} onClick={() => { setActiveTab(tab.key); resetForm() }} style={{ padding: '6px 14px', borderRadius: '9999px', border: 'none', cursor: 'pointer', fontWeight: 700, fontSize: '0.78rem', fontFamily: 'Poppins, sans-serif', background: activeTab === tab.key ? '#1a3c8f' : '#f1f5f9', color: activeTab === tab.key ? 'white' : '#64748b' }}>
            {tab.label}
          </button>
        ))}
      </div>

      {showForm && (
        <div style={{ background: 'white', borderRadius: '12px', padding: '1.25rem', boxShadow: '0 2px 8px rgba(0,0,0,0.06)', marginBottom: '1.5rem' }}>
          <h2 style={{ fontWeight: 800, color: '#1a3c8f', marginBottom: '1rem', fontSize: '1rem' }}>{editId ? 'Edit' : 'Naya'}</h2>



          {activeTab === 'topics' && <><label style={labelStyle}>Subject *</label><select style={inputStyle} value={form.subject_id} onChange={e => setForm(p => ({ ...p, subject_id: e.target.value }))}><option value=''>Select subject</option>{subjects.map(subject => <option key={subject.id} value={subject.id}>{subject.name}</option>)}</select></>}
          <label style={labelStyle}>Name *</label>
          <input style={inputStyle} value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} placeholder="Name likhein..." />
          {activeTab === 'subjects' && <label style={labelStyle}>Icon (Emoji)</label>}
          {activeTab === 'subjects' && <input style={inputStyle} value={form.icon?.replace(/[\p{Extended_Pictographic}\p{Regional_Indicator}\uFE0F\u200D]/gu, '') || ''} onChange={e => setForm(p => ({ ...p, icon: e.target.value.replace(/[\p{Extended_Pictographic}\p{Regional_Indicator}\uFE0F\u200D]/gu, '') }))} placeholder="Optional text label" />}
          {activeTab === 'subjects' && <><label style={labelStyle}>Color</label>
          <input style={{ ...inputStyle, padding: '6px', height: '44px' }} type="color" value={form.color} onChange={e => setForm(p => ({ ...p, color: e.target.value }))} /></>}
          <div style={{ display: 'flex', gap: '0.75rem' }}>
            <button onClick={handleSave} disabled={saving} style={{ ...btnPrimary, flex: 1 }}>{saving ? 'Saving...' : editId ? 'Update' : 'Save'}</button>
            <button onClick={resetForm} style={{ ...btnSecondary, flex: 1 }}>Cancel</button>
          </div>
        </div>
      )}

      {loadError && <p role="alert" style={{ color: '#991b1b', background: '#fee2e2', padding: 10, borderRadius: 8 }}>{loadError} <button type="button" onClick={fetchAll}>Retry</button></p>}
      {loading ? <div style={emptyState}>Loading...</div> : currentData.length > 0 ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          {currentData.map(item => (
            <div key={item.id} style={{ background: 'white', borderRadius: '12px', padding: '1rem', boxShadow: '0 2px 8px rgba(0,0,0,0.06)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span aria-hidden="true" style={{ fontSize: '1rem', fontWeight: 800 }}>{item.name?.trim()?.slice(0, 1)?.toUpperCase() || 'S'}</span>
                <div>
                  <p style={{ fontWeight: 700, color: '#1e293b', fontSize: '0.88rem' }}>{item.name}</p>
                  <p style={{ fontSize: '0.7rem', color: '#94a3b8' }}>
                    {activeTab === 'topics' && item.mock_subjects?.name && `${item.mock_subjects.name} · `}
                    {item.mock_topics?.name && `${item.mock_topics.name}  `}
                    {item.mock_sections?.name && `${item.mock_sections.name}  `}
                    {item.name}
                  </p>
                </div>
              </div>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button onClick={() => handleEdit(item)} style={btnEdit}>Edit</button>
                <button onClick={() => handleDelete(tableMap[activeTab], item.id)} style={btnDelete}>Delete</button>
              </div>
            </div>
          ))}
        </div>
      ) : <div style={emptyState}><p style={{ fontSize: '2rem' }}></p><p>Koi data nahi</p></div>}
    </div>
  )
}
