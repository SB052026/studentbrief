'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import DepartmentMultiSelect from '@/components/admin/DepartmentMultiSelect'
import { inputStyle, labelStyle, btnPrimary, btnSecondary, btnEdit, btnDelete, pageTitle, emptyState } from '@/lib/adminStyles'

export default function AdminSyllabusPage() {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [pdfFileName, setPdfFileName] = useState('')
  const [editId, setEditId] = useState(null)
  const [form, setForm] = useState({ title: '', exam_name: '', department_ids: [], exam_slug: '', resource_type: 'syllabus', syllabus_link: '', description: '', content: '' })

  async function fetchData() {
    setLoading(true)
    setLoadError('')
    try {
      const supabase = createClient()
      const { data, error } = await supabase.from('syllabus').select('*').order('created_at', { ascending: false })
      if (error) throw error
      setItems(data || [])
    } catch (error) {
      setLoadError(error?.message || 'Syllabus data load nahi ho paya.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchData() }, [])

  function resetForm() {
    setForm({ title: '', exam_name: '', department_ids: [], exam_slug: '', resource_type: 'syllabus', syllabus_link: '', description: '', content: '' })
    setPdfFileName('')
    setEditId(null)
    setShowForm(false)
  }

  async function uploadPdf(file) {
    if (!file) return
    const maxSize = 50 * 1024 * 1024
    if (file.type !== 'application/pdf' || !file.name.toLowerCase().endsWith('.pdf')) {
      alert('Sirf valid PDF file upload karein.')
      return
    }
    if (file.size <= 0 || file.size > maxSize) {
      alert('PDF ka size 50 MB se kam hona chahiye.')
      return
    }
    setUploading(true)
    try {
      const supabase = createClient()
      const safeName = file.name.toLowerCase().replace(/[^a-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '')
      const storagePath = `syllabus/${crypto.randomUUID()}-${safeName || 'document.pdf'}`
      const { error } = await supabase.storage.from('pdfs').upload(storagePath, file, {
        contentType: 'application/pdf',
        cacheControl: '3600',
        upsert: false,
      })
      if (error) throw error
      const { data } = supabase.storage.from('pdfs').getPublicUrl(storagePath)
      setForm(p => ({ ...p, syllabus_link: data.publicUrl }))
      setPdfFileName(file.name)
    } catch (error) {
      alert('PDF upload nahi hui: ' + (error?.message || 'Unknown error'))
    } finally {
      setUploading(false)
    }
  }

  async function handleSave() {
    if (!form.title) return alert('Title zaroori hai!')
    if (uploading) return alert('PDF upload poori hone dein.')
    setSaving(true)
    try {
      const supabase = createClient()
      const departmentIds = [...new Set(form.department_ids || [])]
      const examSlug = String(form.exam_slug || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '')
      if (!departmentIds.length) throw new Error('Kam se kam ek department select karein.')
      const data = {
        title: form.title.trim(),
        exam_name: form.exam_name.trim() || null,
        exam_slug: examSlug || null,
        resource_type: form.resource_type,
        file_url: form.syllabus_link || null,
        description: form.description || null,
        content: form.content || null,
      }
      const result = editId
        ? await supabase.from('syllabus').update(data).eq('id', editId).select('id').single()
        : await supabase.from('syllabus').insert(data).select('id').single()
      if (result.error) throw result.error
      const savedId = editId || result.data?.id
      if (!savedId) throw new Error('Saved syllabus ID nahi mila.')
      const { error: clearMapError } = await supabase.from('syllabus_department_map').delete().eq('syllabus_id', savedId)
      if (clearMapError) throw clearMapError
      const { error: mapError } = await supabase.from('syllabus_department_map').insert(
        departmentIds.map((job_category_id) => ({ syllabus_id: savedId, job_category_id }))
      )
      if (mapError) throw mapError
      await fetchData()
      resetForm()
    } catch (error) {
      alert('Save nahi hua: ' + (error?.message || 'Unknown error'))
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(id) {
    if (!confirm('Delete karna chahte hain?')) return
    await createClient().from('syllabus').delete().eq('id', id)
    await fetchData()
  }

  async function handleEdit(item) {
    const { data: mappings, error } = await createClient().from('syllabus_department_map').select('job_category_id').eq('syllabus_id', item.id)
    if (error) { alert('Department mapping load nahi hui: ' + error.message); return }
    setForm({ title: item.title || '', exam_name: item.exam_name || '', department_ids: (mappings || []).map((row) => row.job_category_id), exam_slug: item.exam_slug || '', resource_type: item.resource_type || 'syllabus', syllabus_link: item.file_url || '', description: item.description || '', content: item.content || '' })
    setPdfFileName(item.file_url ? item.file_url.split('/').pop().split('?')[0] : '')
    setEditId(item.id)
    setShowForm(true)
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
        <h1 style={pageTitle}> Syllabus</h1>
        <button onClick={() => { resetForm(); setShowForm(true) }} style={{ background: '#f97316', color: 'white', border: 'none', padding: '8px 16px', borderRadius: '10px', cursor: 'pointer', fontSize: '0.8rem', fontWeight: 700, fontFamily: 'Poppins, sans-serif' }}>+ New</button>
      </div>

      {showForm && (
        <div style={{ background: 'white', borderRadius: '12px', padding: '1.25rem', boxShadow: '0 2px 8px rgba(0,0,0,0.06)', marginBottom: '1.5rem' }}>
          <h2 style={{ fontWeight: 800, color: '#1a3c8f', marginBottom: '1rem', fontSize: '1rem' }}>{editId ? 'Edit' : 'Naya'} Syllabus</h2>
          <label style={labelStyle}>Title *</label>
          <input style={inputStyle} value={form.title} onChange={e => setForm(p => ({ ...p, title: e.target.value }))} placeholder="Syllabus title" />
          <label style={labelStyle}>Exam Name</label>
          <input style={inputStyle} value={form.exam_name} onChange={e => setForm(p => ({ ...p, exam_name: e.target.value }))} placeholder="e.g. SSC GD 2025" />
          <DepartmentMultiSelect value={form.department_ids} onChange={(ids) => setForm(p => ({ ...p, department_ids: ids }))} />
          <label style={labelStyle}>Exam Slug (e.g. ssc_cgl)</label>
          <input style={inputStyle} value={form.exam_slug} onChange={e => setForm(p => ({ ...p, exam_slug: e.target.value }))} placeholder="ssc_cgl" />
          <label style={labelStyle}>Resource Type</label>
          <select style={inputStyle} value={form.resource_type} onChange={e => setForm(p => ({ ...p, resource_type: e.target.value }))}>
            <option value="syllabus">Syllabus</option>
            <option value="exam_pattern">Exam Pattern</option>
          </select>
          <label style={labelStyle}> Upload PDF (Optional, max 50 MB)</label>
          <input type="file" accept="application/pdf,.pdf" disabled={uploading} style={{ ...inputStyle, padding: '8px' }} onChange={e => { uploadPdf(e.target.files?.[0]); e.target.value = '' }} />
          {uploading && <p style={{ fontSize: '0.75rem', color: '#1a3c8f', marginBottom: '0.5rem' }}>PDF upload ho rahi hai...</p>}
          {pdfFileName && <p style={{ fontSize: '0.75rem', color: '#15803d', marginBottom: '0.5rem' }}>Uploaded: {pdfFileName}</p>}
          <label style={labelStyle}>Existing PDF URL (optional)</label>
          <input style={inputStyle} value={form.syllabus_link} onChange={e => { setForm(p => ({ ...p, syllabus_link: e.target.value })); setPdfFileName('') }} placeholder="https://.../document.pdf" />
          <label style={labelStyle}>Description</label>
          <textarea style={{ ...inputStyle, height: '60px', resize: 'vertical' }} value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} />
          
          <label style={labelStyle}> Syllabus Content (Manual)</label>
          <textarea style={{ ...inputStyle, height: '200px', resize: 'vertical' }} value={form.content} onChange={e => setForm(p => ({ ...p, content: e.target.value }))} placeholder="Syllabus content yahan likhein... ya .txt file upload karein" />
          
          <label style={labelStyle}> TXT File Upload (Optional - Content auto fill hoga)</label>
          <input type="file" accept=".txt" style={{ ...inputStyle, padding: '8px' }} onChange={e => {
            const file = e.target.files[0]
            if (!file) return
            const reader = new FileReader()
            reader.onload = evt => setForm(p => ({ ...p, content: evt.target.result }))
            reader.readAsText(file, 'UTF-8')
          }} />
          <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.5rem' }}>
            <button onClick={handleSave} disabled={saving || uploading} style={{ ...btnPrimary, flex: 1 }}>{saving ? 'Saving...' : editId ? 'Update' : 'Save'}</button>
            <button onClick={resetForm} style={{ ...btnSecondary, flex: 1 }}>Cancel</button>
          </div>
        </div>
      )}

      {loadError && <p role="alert" style={{ color: '#991b1b', background: '#fee2e2', padding: 10, borderRadius: 8 }}>{loadError} <button type="button" onClick={fetchData}>Retry</button></p>}
      {loading ? <div style={emptyState}>Loading...</div> : items.length > 0 ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          {items.map(item => (
            <div key={item.id} style={{ background: 'white', borderRadius: '12px', padding: '1rem', boxShadow: '0 2px 8px rgba(0,0,0,0.06)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
              <div style={{ flex: 1 }}>
                <p style={{ fontWeight: 700, color: '#1e293b', fontSize: '0.88rem' }}>{item.title}</p>
                {item.exam_name && <p style={{ fontSize: '0.72rem', color: '#64748b' }}>{item.exam_name}</p>}
              </div>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button onClick={() => handleEdit(item)} style={btnEdit}>Edit</button>
                <button onClick={() => handleDelete(item.id)} style={btnDelete}>Delete</button>
              </div>
            </div>
          ))}
        </div>
      ) : <div style={emptyState}><p style={{ fontSize: '2rem' }}></p><p>Koi syllabus nahi</p></div>}
    </div>
  )
}
