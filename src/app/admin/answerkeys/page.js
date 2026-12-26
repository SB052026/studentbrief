'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import ExamCatalogSelect from '@/components/admin/ExamCatalogSelect'
import { inputStyle, labelStyle, btnPrimary, btnSecondary, btnEdit, btnDelete, pageTitle, emptyState } from '@/lib/adminStyles'

export default function AdminAnswerKeysPage() {
  const [items, setItems] = useState([])
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [editId, setEditId] = useState(null)
  const [examCategoryIds, setExamCategoryIds] = useState([])
  const [mappingLoading, setMappingLoading] = useState(false)
  const [mappingError, setMappingError] = useState('')
  const [form, setForm] = useState({ category_id: '', exam_slug: '', title: '', exam_date: '', answer_key_link: '', description: '' })

  async function fetchData() {
    const supabase = createClient()
    const [{ data: a }, { data: c }] = await Promise.all([
      supabase.from('answerkeys').select('*, answerkey_categories(name)').order('created_at', { ascending: false }),
      supabase.from('answerkey_categories').select('*').order('name'),
    ])
    setItems(a || [])
    setCategories(c || [])
    setLoading(false)
  }

  useEffect(() => { fetchData() }, [])

  useEffect(() => {
    let active = true

    async function loadMappedExamCategories() {
      if (!form.category_id) {
        setExamCategoryIds([])
        setMappingError('')
        setMappingLoading(false)
        return
      }

      setExamCategoryIds([])
      setMappingError('')
      setMappingLoading(true)

      const { data, error } = await createClient()
        .from('answerkey_category_exam_category_map')
        .select('job_category_id')
        .eq('answerkey_category_id', form.category_id)

      if (!active) return

      if (error) {
        setMappingError(error.message)
        setExamCategoryIds([])
      } else {
        setExamCategoryIds((data || []).map((item) => item.job_category_id))
      }
      setMappingLoading(false)
    }

    loadMappedExamCategories()
    return () => { active = false }
  }, [form.category_id])

  function resetForm() {
    setExamCategoryIds([])
    setMappingError('')
    setMappingLoading(false)
    setForm({ category_id: '', exam_slug: '', title: '', exam_date: '', answer_key_link: '', description: '' })
    setEditId(null)
    setShowForm(false)
  }

  async function handleSave() {
    if (!form.title || !form.category_id) return alert('Title aur Category zaroori hai!')
    setSaving(true)
    const supabase = createClient()
    const data = { category_id: form.category_id, exam_slug: form.exam_slug || null, title: form.title, exam_date: form.exam_date || null, answerkey_link: form.answer_key_link || null, description: form.description || null }
    if (editId) await supabase.from('answerkeys').update(data).eq('id', editId)
    else await supabase.from('answerkeys').insert(data)
    await fetchData()
    resetForm()
    setSaving(false)
  }

  async function handleDelete(id) {
    if (!confirm('Delete karna chahte hain?')) return
    await createClient().from('answerkeys').delete().eq('id', id)
    await fetchData()
  }

  function handleEdit(item) {
    setExamCategoryIds([])
    setMappingError('')
    setMappingLoading(Boolean(item.category_id))
    setForm({ category_id: item.category_id || '', exam_slug: item.exam_slug || '', title: item.title || '', exam_date: item.exam_date || '', answer_key_link: item.answerkey_link || '', description: item.description || '' })
    setEditId(item.id)
    setShowForm(true)
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
        <h1 style={pageTitle}>📝 Answer Keys</h1>
        <button onClick={() => { resetForm(); setShowForm(true) }} style={{ background: '#f97316', color: 'white', border: 'none', padding: '8px 16px', borderRadius: '10px', cursor: 'pointer', fontSize: '0.8rem', fontWeight: 700, fontFamily: 'Poppins, sans-serif' }}>+ New</button>
      </div>

      {showForm && (
        <div style={{ background: 'white', borderRadius: '12px', padding: '1.25rem', boxShadow: '0 2px 8px rgba(0,0,0,0.06)', marginBottom: '1.5rem' }}>
          <h2 style={{ fontWeight: 800, color: '#1a3c8f', marginBottom: '1rem', fontSize: '1rem' }}>{editId ? 'Edit' : 'Naya'} Answer Key</h2>
          <label style={labelStyle}>Category *</label>
          <select value={form.category_id} onChange={e => { const categoryId = e.target.value; setExamCategoryIds([]); setMappingError(''); setMappingLoading(Boolean(categoryId)); setForm(p => ({ ...p, category_id: categoryId, exam_slug: '' })) }} style={inputStyle}>
            <option value="">Select</option>
            {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <ExamCatalogSelect
            categoryIds={examCategoryIds}
            emptyCategoryMessage={mappingLoading ? 'Loading category mapping…' : mappingError ? 'Mapping unavailable' : form.category_id ? 'No linked exam category' : 'Select category first'}
            value={form.exam_slug}
            onChange={(value) => setForm(p => ({ ...p, exam_slug: value }))}
          />
          {mappingError ? <small role="alert" style={{ color: '#b91c1c' }}>Category mapping load nahi hui: {mappingError}</small> : null}
          {!mappingLoading && !mappingError && form.category_id && examCategoryIds.length === 0 ? (
            <small style={{ color: '#64748b', display: 'block', marginTop: '-0.35rem', marginBottom: '0.75rem' }}>
              Is Answer Keys Category ke liye abhi koi Exam Category linked nahi hai.
            </small>
          ) : null}
          <label style={labelStyle}>Title *</label>
          <input style={inputStyle} value={form.title} onChange={e => setForm(p => ({ ...p, title: e.target.value }))} placeholder="Answer key title" />
          <label style={labelStyle}>Exam Date</label>
          <input style={inputStyle} type="date" value={form.exam_date} onChange={e => setForm(p => ({ ...p, exam_date: e.target.value }))} />
          <label style={labelStyle}>Answer Key Link</label>
          <input style={inputStyle} value={form.answer_key_link} onChange={e => setForm(p => ({ ...p, answer_key_link: e.target.value }))} placeholder="https://..." />
          <label style={labelStyle}>Description</label>
          <textarea style={{ ...inputStyle, height: '60px', resize: 'vertical' }} value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} />
          <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.5rem' }}>
            <button onClick={handleSave} disabled={saving} style={{ ...btnPrimary, flex: 1 }}>{saving ? 'Saving...' : editId ? 'Update' : 'Save'}</button>
            <button onClick={resetForm} style={{ ...btnSecondary, flex: 1 }}>Cancel</button>
          </div>
        </div>
      )}

      {loading ? <div style={emptyState}>Loading...</div> : items.length > 0 ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          {items.map(item => (
            <div key={item.id} style={{ background: 'white', borderRadius: '12px', padding: '1rem', boxShadow: '0 2px 8px rgba(0,0,0,0.06)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
              <div style={{ flex: 1 }}>
                <span style={{ background: '#fce7f3', color: '#9d174d', padding: '2px 8px', borderRadius: '9999px', fontSize: '0.65rem', fontWeight: 700 }}>{item.answerkey_categories?.name}</span>
                <p style={{ fontWeight: 700, color: '#1e293b', fontSize: '0.88rem', marginTop: '4px' }}>{item.title}</p>
              </div>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button onClick={() => handleEdit(item)} style={btnEdit}>Edit</button>
                <button onClick={() => handleDelete(item.id)} style={btnDelete}>Delete</button>
              </div>
            </div>
          ))}
        </div>
      ) : <div style={emptyState}><p style={{ fontSize: '2rem' }}>📝</p><p>Koi answer key nahi</p></div>}
    </div>
  )
}
