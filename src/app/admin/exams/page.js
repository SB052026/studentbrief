'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { inputStyle, labelStyle, btnPrimary, btnSecondary, btnEdit, pageTitle, emptyState } from '@/lib/adminStyles'

const emptyForm = { category_id: '', name: '', slug: '', is_active: true }

function makeSlug(value) {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '')
}

export default function AdminExamCatalogPage() {
  const [categories, setCategories] = useState([])
  const [exams, setExams] = useState([])
  const [form, setForm] = useState(emptyForm)
  const [editId, setEditId] = useState(null)
  const [showForm, setShowForm] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function fetchData() {
    const supabase = createClient()
    const [{ data: categoryRows, error: categoryError }, { data: examRows, error: examError }] = await Promise.all([
      supabase.from('job_categories').select('id,name,slug').order('name'),
      supabase.from('exam_catalog').select('id,category_id,name,slug,is_active,job_categories(name)').order('name'),
    ])
    setCategories(categoryRows || [])
    setExams(examRows || [])
    setError(categoryError?.message || examError?.message || '')
    setLoading(false)
  }

  useEffect(() => { fetchData() }, [])

  function resetForm() {
    setForm(emptyForm)
    setEditId(null)
    setShowForm(false)
    setError('')
  }

  async function handleSave() {
    const slug = makeSlug(form.slug || form.name)
    if (!form.category_id || !form.name.trim() || !slug) {
      setError('Category, Exam Name aur valid Exam Slug zaroori hain.')
      return
    }
    setSaving(true)
    setError('')
    const payload = { category_id: form.category_id, name: form.name.trim(), slug, is_active: form.is_active }
    const supabase = createClient()
    const result = editId
      ? await supabase.from('exam_catalog').update(payload).eq('id', editId)
      : await supabase.from('exam_catalog').insert(payload)
    if (result.error) {
      setError(result.error.message)
      setSaving(false)
      return
    }
    await fetchData()
    resetForm()
    setSaving(false)
  }

  function handleEdit(item) {
    setForm({ category_id: item.category_id, name: item.name, slug: item.slug, is_active: item.is_active })
    setEditId(item.id)
    setShowForm(true)
    setError('')
  }

  async function toggleActive(item) {
    const { error: updateError } = await createClient()
      .from('exam_catalog')
      .update({ is_active: !item.is_active })
      .eq('id', item.id)
    if (updateError) setError(updateError.message)
    else await fetchData()
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', marginBottom: '1rem' }}>
        <h1 style={pageTitle}>🎓 Exam Catalog</h1>
        <button onClick={() => { resetForm(); setShowForm(true) }} style={{ background: '#f97316', color: 'white', border: 0, padding: '8px 14px', borderRadius: '9px', fontWeight: 700 }}>+ New Exam</button>
      </div>
      <p style={{ color: '#64748b', fontSize: '0.82rem', marginBottom: '1rem' }}>Exam ko uski category se map karein. Yahi mapping public Exam Categories aur resource forms ko drive karti hai.</p>

      {showForm ? (
        <div style={{ background: 'white', borderRadius: '12px', padding: '1.25rem', boxShadow: '0 2px 8px rgba(0,0,0,0.06)', marginBottom: '1.25rem' }}>
          <h2 style={{ fontSize: '1rem', fontWeight: 800, color: '#1a3c8f', marginBottom: '1rem' }}>{editId ? 'Edit Exam' : 'Add Exam'}</h2>
          <label style={labelStyle}>Category *</label>
          <select style={inputStyle} value={form.category_id} onChange={(event) => setForm((current) => ({ ...current, category_id: event.target.value }))}>
            <option value="">Select category</option>
            {categories.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
          <label style={labelStyle}>Exam Name *</label>
          <input style={inputStyle} value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value, slug: editId ? current.slug : makeSlug(event.target.value) }))} placeholder="e.g. SSC CGL" />
          <label style={labelStyle}>Exam Slug *</label>
          <input style={inputStyle} value={form.slug} onChange={(event) => setForm((current) => ({ ...current, slug: makeSlug(event.target.value) }))} placeholder="ssc_cgl" />
          <label style={{ ...labelStyle, display: 'flex', alignItems: 'center', gap: '8px', marginTop: '12px' }}>
            <input type="checkbox" checked={form.is_active} onChange={(event) => setForm((current) => ({ ...current, is_active: event.target.checked }))} />
            Active on public Exam Categories
          </label>
          {error ? <p role="alert" style={{ color: '#b91c1c', fontSize: '0.8rem', marginTop: '8px' }}>{error}</p> : null}
          <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1rem' }}>
            <button onClick={handleSave} disabled={saving} style={{ ...btnPrimary, flex: 1 }}>{saving ? 'Saving…' : editId ? 'Update' : 'Save'}</button>
            <button onClick={resetForm} style={{ ...btnSecondary, flex: 1 }}>Cancel</button>
          </div>
        </div>
      ) : null}

      {error && !showForm ? <p role="alert" style={{ color: '#b91c1c', marginBottom: '1rem' }}>{error}</p> : null}
      {loading ? <div style={emptyState}>Loading exams…</div> : exams.length ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
          {exams.map((item) => (
            <div key={item.id} style={{ background: 'white', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '0.9rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem' }}>
              <div style={{ minWidth: 0 }}>
                <p style={{ color: '#1e293b', fontWeight: 750 }}>{item.name}</p>
                <p style={{ color: '#64748b', fontSize: '0.72rem' }}>{item.job_categories?.name} · {item.slug}</p>
                <p style={{ color: item.is_active ? '#166534' : '#92400e', fontSize: '0.7rem', marginTop: '3px' }}>{item.is_active ? 'Active' : 'Hidden from public list'}</p>
              </div>
              <div style={{ display: 'flex', gap: '0.5rem', flexShrink: 0 }}>
                <button onClick={() => handleEdit(item)} style={btnEdit}>Edit</button>
                <button onClick={() => toggleActive(item)} style={btnSecondary}>{item.is_active ? 'Disable' : 'Enable'}</button>
              </div>
            </div>
          ))}
        </div>
      ) : <div style={emptyState}>Abhi Exam Catalog empty hai. Pehle exams add karein.</div>}
    </div>
  )
}
