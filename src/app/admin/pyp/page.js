'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import DepartmentMultiSelect from '@/components/admin/DepartmentMultiSelect'
import { PUBLIC_IMAGE_ACCEPT, validatePublicImageFile } from '@/lib/imageUpload'
import { inputStyle, labelStyle, btnPrimary, btnSecondary, btnEdit, btnDelete, pageTitle, emptyState } from '@/lib/adminStyles'

async function questionBank(payload) {
  const response = await fetch('/api/admin/question-bank', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store',
    credentials: 'same-origin',
    body: JSON.stringify(payload),
  })
  const result = await response.json().catch(() => ({}))
  if (!response.ok || !result.ok) throw new Error(result.error || 'Question operation failed.')
  return result
}

export default function AdminPYPPage() {
  const [items, setItems] = useState([])
  const [subjects, setSubjects] = useState([])
  const [topics, setTopics] = useState([])
  const [questions, setQuestions] = useState([])
  const [selectedPYP, setSelectedPYP] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [showQForm, setShowQForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [editId, setEditId] = useState(null)
  const [editingQuestionId, setEditingQuestionId] = useState(null)
  const [departmentIds, setDepartmentIds] = useState([])
  const [form, setForm] = useState({ mode: 'year-wise', exam_name: '', exam_slug: '', year: '', shift: '', subject_ids: [], topic_ids: [], pdf_url: '', description: '', total_marks: '100', duration_minutes: '90', logo_url: '' })
  const [qForm, setQForm] = useState({ question: '', option_a: '', option_b: '', option_c: '', option_d: '', category: '', topic: '', exam: '', shift: '', date: '', year: '', correct_option: 'A', explanation: '', question_image: '', option_a_image: '', option_b_image: '', option_c_image: '', option_d_image: '', explanation_image: '', hi: { question: '', option_a: '', option_b: '', option_c: '', option_d: '', explanation: '', question_image: '', option_a_image: '', option_b_image: '', option_c_image: '', option_d_image: '', explanation_image: '' } })

  async function fetchData() {
    setLoading(true)
    setLoadError('')
    try {
      const supabase = createClient()
      const { data, error } = await supabase.from('pyp').select('*').order('created_at', { ascending: false })
      if (error) throw error
      setItems(data || [])
      const [subjectResult, topicResult] = await Promise.all([supabase.from('mock_subjects').select('id,name').order('name'), supabase.from('mock_topics').select('id,subject_id,name').order('name')])
      if (subjectResult.error || topicResult.error) throw subjectResult.error || topicResult.error
      setSubjects(subjectResult.data || [])
      setTopics(topicResult.data || [])
    } catch (error) {
      setLoadError(error?.message || 'PYP data load nahi ho paya.')
    } finally {
      setLoading(false)
    }
  }

  async function fetchQuestions(pypId) {
    try {
      const result = await questionBank({ kind: 'pyp', action: 'list', parentId: pypId })
      setQuestions(result.questions || [])
    } catch (error) { alert(error.message); setQuestions([]) }
  }

  useEffect(() => { fetchData() }, [])

  function resetForm() {
    setForm({ mode: 'year-wise', exam_name: '', exam_slug: '', year: '', shift: '', subject_ids: [], topic_ids: [], pdf_url: '', description: '', total_marks: '100', duration_minutes: '90', logo_url: '' })
    setDepartmentIds([])
    setEditId(null)
    setShowForm(false)
  }

  function resetQForm() {
    setQForm({ question: '', option_a: '', option_b: '', option_c: '', option_d: '', category: '', topic: '', exam: '', shift: '', date: '', year: '', correct_option: 'A', explanation: '', question_image: '', option_a_image: '', option_b_image: '', option_c_image: '', option_d_image: '', explanation_image: '', hi: { question: '', option_a: '', option_b: '', option_c: '', option_d: '', explanation: '', question_image: '', option_a_image: '', option_b_image: '', option_c_image: '', option_d_image: '', explanation_image: '' } })
    setEditingQuestionId(null)
    setShowQForm(false)
  }

  async function handleSave() {
    if (!form.exam_name.trim()) return alert('Exam name zaroori hai!')
    if (form.mode === 'year-wise' && (!form.year || !form.subject_ids.length)) return alert('Year-wise paper ke liye year aur kam se kam ek subject select karein.')
    if (form.mode === 'subject-wise' && form.subject_ids.length !== 1) return alert('Subject-wise mode mein exactly one subject select karein.')
    if (form.mode === 'topic-wise' && (form.subject_ids.length !== 1 || !form.topic_ids.length)) return alert('Topic-wise mode mein one subject aur kam se kam one topic select karein.')
    setSaving(true)
    const supabase = createClient()
    const durationMinutes = Number.parseInt(form.duration_minutes, 10)
    if (!Number.isInteger(durationMinutes) || durationMinutes < 1 || durationMinutes > 600) { alert('Duration 1 se 600 minutes ke beech honi chahiye.'); setSaving(false); return }
    const selectedDepartments = [...new Set(departmentIds)]
    if (!selectedDepartments.length) { alert('Kam se kam ek department select karein.'); setSaving(false); return }
    const data = { mode: form.mode, exam_name: form.exam_name.trim(), exam_slug: form.exam_slug.trim().toLowerCase().replace(/[\\s-]+/g, '_') || null, year: form.year ? parseInt(form.year, 10) : null, shift: form.shift.trim() || null, subject_ids: form.subject_ids, topic_ids: form.mode === 'topic-wise' ? form.topic_ids : form.mode === 'subject-wise' ? topics.filter(topic => topic.subject_id === form.subject_ids[0]).map(topic => topic.id) : [], file_url: form.pdf_url || null, duration_minutes: durationMinutes }
    const saveResult = editId
      ? await supabase.from('pyp').update(data).eq('id', editId).select('id').single()
      : await supabase.from('pyp').insert(data).select('id').single()
    if (saveResult.error) { alert('Error: ' + saveResult.error.message); setSaving(false); return }
    const savedId = editId || saveResult.data?.id
    if (!savedId) { alert('Saved PYP ID nahi mila.'); setSaving(false); return }
    const { error: clearMapError } = await supabase.from('pyp_department_map').delete().eq('pyp_id', savedId)
    if (clearMapError) { alert('Department mapping clear nahi hui: ' + clearMapError.message); setSaving(false); return }
    const { error: mapError } = await supabase.from('pyp_department_map').insert(selectedDepartments.map((job_category_id) => ({ pyp_id: savedId, job_category_id })))
    if (mapError) { alert('Department mapping save nahi hui: ' + mapError.message); setSaving(false); return }
    await fetchData()
    resetForm()
    setSaving(false)
  }

  async function handleDelete(id) {
    if (!confirm('Delete this paper and all its questions and question images permanently?')) return
    try {
      await questionBank({ kind: 'pyp', action: 'delete_parent', parentId: id })
      await fetchData()
    } catch (error) { alert(error.message || 'Paper could not be deleted.') }
  }

  async function handleEdit(item) {
    const { data: mappings, error } = await createClient().from('pyp_department_map').select('job_category_id').eq('pyp_id', item.id)
    if (error) { alert('Department mapping load nahi hui: ' + error.message); return }
    setDepartmentIds((mappings || []).map((row) => row.job_category_id))
    setForm({ mode: item.mode || 'year-wise', exam_name: item.exam_name || '', exam_slug: item.exam_slug || '', year: item.year || '', shift: item.shift || '', subject_ids: item.subject_ids || [], topic_ids: item.topic_ids || [], pdf_url: item.file_url || '', description: item.description || '', total_marks: String(item.total_marks || 100), duration_minutes: String(item.duration_minutes || 90), logo_url: item.logo_url || '' })
    setEditId(item.id)
    setShowForm(true)
  }

  async function uploadImage(file, field) {
    if (!file) return
    const validationError = validatePublicImageFile(file)
    if (validationError) { alert(validationError); return }
    setUploading(true)
    try {
      const formData = new FormData()
      formData.append('file', file)
      const response = await fetch('/api/admin/question-images', { method: 'POST', credentials: 'same-origin', cache: 'no-store', body: formData })
      const result = await response.json().catch(() => ({}))
      if (!response.ok || !result.ok) throw new Error(result.error || 'Image upload failed.')
      const [language, imageField] = field.includes('.') ? field.split('.') : [null, field]
      const previous = language ? qForm[language]?.[imageField] : qForm[imageField]
      if (!editingQuestionId && previous) {
        const cleanup = await fetch('/api/admin/question-images', { method: 'DELETE', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url: previous }) })
        const cleanupResult = await cleanup.json().catch(() => ({}))
        if (!cleanup.ok || !cleanupResult.ok) throw new Error(cleanupResult.error || 'Previous image could not be permanently deleted.')
      }
      setQForm(p => language ? ({ ...p, [language]: { ...p[language], [imageField]: result.url } }) : ({ ...p, [imageField]: result.url }))
    } catch (error) { alert(error.message || 'Image upload failed.') }
    finally { setUploading(false) }
  }

  function editQuestion(q) {
    setEditingQuestionId(q.id)
    setQForm({ ...q, explanation_image: q.explanation_image || '', hi: {
      question: q.translations?.hi?.question || '', option_a: q.translations?.hi?.option_a || '', option_b: q.translations?.hi?.option_b || '', option_c: q.translations?.hi?.option_c || '', option_d: q.translations?.hi?.option_d || '', explanation: q.translations?.hi?.explanation || '',
      question_image: q.translations?.hi?.question_image || '', option_a_image: q.translations?.hi?.option_a_image || '', option_b_image: q.translations?.hi?.option_b_image || '', option_c_image: q.translations?.hi?.option_c_image || '', option_d_image: q.translations?.hi?.option_d_image || '', explanation_image: q.translations?.hi?.explanation_image || '',
    } })
    setShowQForm(true)
  }

  async function removeImage(field) {
    const [language, imageField] = field.includes('.') ? field.split('.') : [null, field]
    const previous = language ? qForm[language]?.[imageField] : qForm[imageField]
    if (!previous) return
    if (!editingQuestionId) {
      const response = await fetch('/api/admin/question-images', { method: 'DELETE', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url: previous }) })
      const result = await response.json().catch(() => ({}))
      if (!response.ok || !result.ok) { alert(result.error || 'Image could not be deleted.'); return }
    }
    setQForm(p => language ? ({ ...p, [language]: { ...p[language], [imageField]: '' } }) : ({ ...p, [imageField]: '' }))
  }

  async function cancelQForm() {
    const original = editingQuestionId ? questions.find(item => item.id === editingQuestionId) : null
    const imageFields = ['question_image','option_a_image','option_b_image','option_c_image','option_d_image','explanation_image']
    const urls = [
      ...imageFields.map(field => qForm[field] && qForm[field] !== original?.[field] ? qForm[field] : null),
      ...imageFields.map(field => qForm.hi?.[field] && qForm.hi[field] !== original?.translations?.hi?.[field] ? qForm.hi[field] : null),
    ].filter(Boolean)
    await Promise.all(urls.map(url => fetch('/api/admin/question-images', { method: 'DELETE', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url }) })))
    resetQForm()
  }

  async function handleSaveQuestion() {
    if (!qForm.question && !qForm.question_image) return alert('Question ya image zaroori hai!')
    setSaving(true)
    try {
      await questionBank({ kind: 'pyp', action: editingQuestionId ? 'update' : 'create', ...(editingQuestionId ? { id: editingQuestionId } : {}), parentId: selectedPYP.id, question: { ...qForm, translations: { hi: qForm.hi } } })
    } catch (error) { alert(error.message); setSaving(false); return }
    await fetchQuestions(selectedPYP.id)
    resetQForm()
    setSaving(false)
  }

  function renderImageControl(field, value, labelText) {
    return <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', margin: '6px 0 10px' }}>
      <label style={{ ...labelStyle, margin: 0 }}>{labelText} (Optional)</label>
      <input type="file" accept={PUBLIC_IMAGE_ACCEPT} onChange={e => { uploadImage(e.target.files?.[0], field); e.target.value = '' }} style={{ fontSize: '0.72rem' }} />
      {value && <><img src={value} alt={labelText + ' preview'} style={{ maxWidth: 220, maxHeight: 130, width: 'auto', height: 'auto', objectFit: 'contain', borderRadius: 6 }} /><button type="button" onClick={() => removeImage(field)} style={btnDelete}>Remove</button></>}
    </div>
  }

  function parseCSVLine(line) {
    const result = []
    let current = ''
    let inQuotes = false
    for (let i = 0; i < line.length; i++) {
      const char = line[i]
      if (char === '"') {
        inQuotes = !inQuotes
      } else if (char === ',' && !inQuotes) {
        result.push(current.trim())
        current = ''
      } else {
        current += char
      }
    }
    result.push(current.trim())
    return result
  }

  async function handleCSVUpload(e) {
    const file = e.target.files[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = async (evt) => {
      const text = evt.target.result
      const lines = text.split('\n').filter(l => l.trim())
      const headers = parseCSVLine(lines[0]).map(h => h.replace(/"/g, '').trim())
      const rows = []
      for (let i = 1; i < lines.length; i++) {
        const values = parseCSVLine(lines[i]).map(v => v.replace(/"/g, '').trim())
        const row = {}
        headers.forEach((h, idx) => { row[h] = values[idx] || '' })
        if (!row.question && !row.question_image) continue
        rows.push({
          question: row.question || '',
          option_a: row.option_a || '',
          option_b: row.option_b || '',
          option_c: row.option_c || '',
          option_d: row.option_d || '',
          correct_option: row.correct_option?.toUpperCase().trim() || 'A',
          explanation: row.explanation || null,
          question_image: row.question_image || null,
          option_a_image: row.option_a_image || null,
          option_b_image: row.option_b_image || null,
          option_c_image: row.option_c_image || null,
          option_d_image: row.option_d_image || null,
          explanation_image: row.explanation_image || null,
          category: row.category || '', topic: row.topic || '', exam: row.exam_name || row.exam || '', shift: row.shift || '', date: row.date || '', year: row.year || '',
        })
      }
      try {
        const result = rows.length
          ? await questionBank({ kind: 'pyp', action: 'bulk_create', parentId: selectedPYP.id, questions: rows })
          : { inserted: 0 }
        await fetchQuestions(selectedPYP.id)
        alert(`${result.inserted} questions upload ho gaye!`)
      } catch (error) { alert(error.message) }
    }
    reader.readAsText(file, 'UTF-8')
  }

  async function handleDeleteQuestion(id) {
    if (!confirm('Delete karna chahte hain?')) return
    try {
      await questionBank({ kind: 'pyp', action: 'delete', id })
      await fetchQuestions(selectedPYP.id)
    } catch (error) { alert(error.message) }
  }

  return (
    <div>
      {selectedPYP ? (
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <div>
              <button onClick={() => { setSelectedPYP(null); setQuestions([]) }} style={{ background: 'none', border: 'none', color: '#1a3c8f', cursor: 'pointer', fontWeight: 700, fontFamily: 'Poppins, sans-serif', fontSize: '0.85rem' }}> Back</button>
              <h1 style={{ ...pageTitle, marginBottom: 0 }}>{selectedPYP.exam_name}</h1>
            </div>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              {/* CSV Upload */}
              <label style={{ background: '#16a34a', color: 'white', border: 'none', padding: '8px 14px', borderRadius: '10px', cursor: 'pointer', fontSize: '0.78rem', fontWeight: 700, fontFamily: 'Poppins, sans-serif' }}>
                 CSV Upload
                <input type="file" accept=".csv" onChange={handleCSVUpload} style={{ display: 'none' }} />
              </label>
              <button onClick={() => setShowQForm(true)} style={{ background: '#f97316', color: 'white', border: 'none', padding: '8px 16px', borderRadius: '10px', cursor: 'pointer', fontSize: '0.8rem', fontWeight: 700, fontFamily: 'Poppins, sans-serif' }}>+ Question</button>
            </div>
          </div>

          {showQForm && (
            <div style={{ background: 'white', borderRadius: '12px', padding: '1.25rem', boxShadow: '0 2px 8px rgba(0,0,0,0.06)', marginBottom: '1.5rem' }}>
              <h2 style={{ fontWeight: 800, color: '#1a3c8f', marginBottom: '1rem', fontSize: '1rem' }}>{editingQuestionId ? 'Edit Question' : 'Naya Question'}</h2>

              <label style={labelStyle}>Question</label>
              <textarea style={{ ...inputStyle, height: '70px', resize: 'vertical' }} value={qForm.question} onChange={e => setQForm(p => ({ ...p, question: e.target.value }))} placeholder="Question text (ya sirf image upload karo)" />

              {renderImageControl('question_image', qForm.question_image, 'Question Image')}

              {['a','b','c','d'].map(opt => (
                <div key={opt}>
                  <label style={labelStyle}>Option {opt.toUpperCase()}</label>
                  <input style={inputStyle} value={qForm[`option_${opt}`]} onChange={e => setQForm(p => ({ ...p, [`option_${opt}`]: e.target.value }))} placeholder={`Option ${opt.toUpperCase()} text`} />
                  {renderImageControl(`option_${opt}_image`, qForm[`option_${opt}_image`], 'Option '+opt.toUpperCase()+' Image')}
                </div>
              ))}

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: '0.6rem', margin: '0.8rem 0' }}>
                {['category','topic','exam','shift','date','year'].map(field => <div key={field}><label style={labelStyle}>{field === 'exam' ? 'Exam Name' : field[0].toUpperCase()+field.slice(1)} (Optional)</label>{field === 'category' && selectedPYP.subject_ids?.length ? <select style={inputStyle} value={qForm.category} onChange={e => setQForm(p => ({ ...p, category: e.target.value, topic: '' }))}><option value="">Select subject</option>{subjects.filter(subject => selectedPYP.subject_ids.includes(subject.id)).map(subject => <option key={subject.id} value={subject.name}>{subject.name}</option>)}</select> : field === 'topic' && selectedPYP.topic_ids?.length ? <select style={inputStyle} value={qForm.topic} onChange={e => setQForm(p => ({ ...p, topic: e.target.value }))}><option value="">Select topic</option>{topics.filter(topic => selectedPYP.topic_ids.includes(topic.id)).map(topic => <option key={topic.id} value={topic.name}>{topic.name}</option>)}</select> : <input style={inputStyle} value={qForm[field] || ''} onChange={e => setQForm(p => ({ ...p, [field]: e.target.value }))} placeholder={field[0].toUpperCase()+field.slice(1)} />}</div>)}
              </div>
              <label style={labelStyle}>Correct Option</label>
              <select value={qForm.correct_option} onChange={e => setQForm(p => ({ ...p, correct_option: e.target.value }))} style={inputStyle}>
                {['A','B','C','D'].map(o => <option key={o} value={o}>{o}</option>)}
              </select>

              <label style={labelStyle}>Explanation</label>
              <textarea style={{ ...inputStyle, height: '60px', resize: 'vertical' }} value={qForm.explanation} onChange={e => setQForm(p => ({ ...p, explanation: e.target.value }))} />
              {renderImageControl('explanation_image', qForm.explanation_image, 'Explanation Image')}

              <h3 style={{ fontWeight: 800, color: '#1a3c8f', margin: '16px 0 8px' }}>Hindi Translation · Optional</h3>
              {['question','option_a','option_b','option_c','option_d','explanation'].map(field => <div key={field}>
                <label style={labelStyle}>{field === 'question' ? 'प्रश्न' : field === 'explanation' ? 'व्याख्या' : 'विकल्प '+field.slice(-1).toUpperCase()}</label>
                <textarea style={{ ...inputStyle, minHeight: 60, resize: 'vertical' }} value={qForm.hi[field]} onChange={e => setQForm(p => ({ ...p, hi: { ...p.hi, [field]: e.target.value } }))} />
                {renderImageControl('hi.'+field+'_image', qForm.hi[field+'_image'], field === 'question' ? 'प्रश्न की Image' : field === 'explanation' ? 'व्याख्या की Image' : 'विकल्प '+field.slice(-1).toUpperCase()+' की Image')}
              </div>)}

              {uploading && <p style={{ fontSize: '0.72rem', color: '#1a3c8f', fontWeight: 600, marginBottom: '0.5rem' }}> Image upload ho rahi hai...</p>}

              <div style={{ display: 'flex', gap: '0.75rem' }}>
                <button onClick={handleSaveQuestion} disabled={saving || uploading} style={{ ...btnPrimary, flex: 1 }}>{saving ? 'Saving...' : 'Save'}</button>
                <button onClick={cancelQForm} style={{ ...btnSecondary, flex: 1 }}>Cancel</button>
              </div>
            </div>
          )}

          <p style={{ fontSize: '0.78rem', color: '#64748b', marginBottom: '0.75rem' }}>Total: {questions.length} questions</p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {questions.map((q, i) => (
              <div key={q.id} style={{ background: 'white', borderRadius: '12px', padding: '0.875rem', boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem' }}>
                  <div style={{ flex: 1 }}>
                    <p style={{ fontWeight: 600, color: '#1e293b', fontSize: '0.82rem' }}>Q{i+1}. {q.question}</p>
                    {q.question_image && <img src={q.question_image} alt="Q" style={{ width: '80px', height: '60px', objectFit: 'cover', borderRadius: '6px', marginTop: '4px' }} />}
                    <p style={{ fontSize: '0.7rem', color: '#16a34a', marginTop: '4px', fontWeight: 600 }}>✓ {q.correct_option}</p>
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}><button onClick={() => editQuestion(q)} style={btnEdit}>Edit</button><button onClick={() => handleDeleteQuestion(q.id)} style={btnDelete}>Delete</button></div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <h1 style={pageTitle}> PYP Papers</h1>
            <button onClick={() => { resetForm(); setShowForm(true) }} style={{ background: '#172f68', color: 'white', border: 'none', padding: '7px 12px', borderRadius: 8, cursor: 'pointer', fontSize: '0.78rem', fontWeight: 700, whiteSpace: 'nowrap' }}>Add Test</button>
          </div>

          {showForm && (
            <div style={{ background: 'white', borderRadius: '12px', padding: '1.25rem', boxShadow: '0 2px 8px rgba(0,0,0,0.06)', marginBottom: '1.5rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: '1rem' }}><h2 style={{ fontWeight: 800, color: '#1a3c8f', fontSize: '1rem' }}>{editId ? 'Edit' : 'New'} PYQ</h2><button type="button" onClick={handleSave} disabled={saving} style={{ ...btnPrimary, padding: '7px 12px', minWidth: 0, whiteSpace: 'nowrap' }}>{saving ? 'Saving…' : 'Save'}</button></div>
              <label style={labelStyle}>PYQ Mode *</label>
              <select style={inputStyle} value={form.mode} onChange={e => setForm(p => ({ ...p, mode: e.target.value, subject_ids: [], topic_ids: [] }))}>
                <option value="year-wise">Year-Wise Paper (All Subjects)</option>
                <option value="subject-wise">Subject-Wise PYQ</option>
                <option value="topic-wise">Topic-Wise PYQ</option>
              </select>
              <label style={labelStyle}>Exam Name *</label>
              <input style={inputStyle} value={form.exam_name} onChange={e => setForm(p => ({ ...p, exam_name: e.target.value }))} placeholder="e.g. SSC CGL" />
              <label style={labelStyle}>Exam Slug (e.g. ssc_cgl)</label>
              <input style={inputStyle} value={form.exam_slug} onChange={e => setForm(p => ({ ...p, exam_slug: e.target.value }))} placeholder="ssc_cgl" />
              <DepartmentMultiSelect value={departmentIds} onChange={setDepartmentIds} />
              <label style={labelStyle}>Subjects *</label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(180px,1fr))', gap: 8, border: '1px solid #e2e8f0', borderRadius: 8, padding: 10 }}>
                {subjects.map(subject => <label key={subject.id} style={{ display: 'flex', gap: 7, alignItems: 'center', fontSize: 13 }}>
                  <input type="checkbox" checked={form.subject_ids.includes(subject.id)} disabled={form.mode !== 'year-wise' && form.subject_ids.length > 0 && !form.subject_ids.includes(subject.id)} onChange={() => setForm(p => ({ ...p, subject_ids: p.subject_ids.includes(subject.id) ? p.subject_ids.filter(id => id !== subject.id) : (p.mode === 'year-wise' ? [...p.subject_ids, subject.id] : [subject.id]), topic_ids: [] }))} />{subject.name}
                </label>)}
                {!subjects.length && <span>No subjects found. Add subjects first.</span>}
              </div>
              {form.mode === 'topic-wise' && <>
                <label style={labelStyle}>Topics *</label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(180px,1fr))', gap: 8, border: '1px solid #e2e8f0', borderRadius: 8, padding: 10 }}>
                  {topics.filter(topic => topic.subject_id === form.subject_ids[0]).map(topic => <label key={topic.id} style={{ display: 'flex', gap: 7, alignItems: 'center', fontSize: 13 }}><input type="checkbox" checked={form.topic_ids.includes(topic.id)} onChange={() => setForm(p => ({ ...p, topic_ids: p.topic_ids.includes(topic.id) ? p.topic_ids.filter(id => id !== topic.id) : [...p.topic_ids, topic.id] }))}/>{topic.name}</label>)}
                </div>
              </>}
              {form.mode === 'year-wise' && <>
                <label style={labelStyle}>Year *</label>
                <input style={inputStyle} type="number" min="1900" max="2100" value={form.year} onChange={e => setForm(p => ({ ...p, year: e.target.value }))} placeholder="e.g. 2024" />
              </>}
              <label style={labelStyle}>Shift (Optional)</label>
              <input style={inputStyle} value={form.shift} onChange={e => setForm(p => ({ ...p, shift: e.target.value }))} placeholder="e.g. Shift 1" />
              <label style={labelStyle}> Test Duration (Minutes)</label>
              <input style={inputStyle} type="number" min="1" max="600" step="1" value={form.duration_minutes} onChange={e => setForm(p => ({ ...p, duration_minutes: e.target.value }))} placeholder="90" />
              <label style={labelStyle}> Exam Logo (Optional)</label>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '0.6rem' }}>
                <input type="file" accept={PUBLIC_IMAGE_ACCEPT} style={{ flex: 1, fontSize: '0.78rem' }}
                  onChange={async e => {
                    const file = e.target.files[0]; if (!file) return
                    const validationError = validatePublicImageFile(file)
                    if (validationError) { alert(validationError); e.target.value = ''; return }
                    const supabase = createClient()
                    const fileName = Date.now() + '-' + file.name.replace(/[^a-z0-9.]/gi, '_')
                    const { error } = await supabase.storage.from('question-images').upload(fileName, file, { upsert: true })
                    if (!error) { const { data } = supabase.storage.from('question-images').getPublicUrl(fileName); setForm(p => ({ ...p, logo_url: data.publicUrl })) }
                  }}
                />
                {form.logo_url && <img src={form.logo_url} alt="logo" style={{ width: '40px', height: '40px', borderRadius: '8px', objectFit: 'cover' }} />}
              </div>
              <label style={labelStyle}>PDF Link</label>
              <input style={inputStyle} value={form.pdf_url} onChange={e => setForm(p => ({ ...p, pdf_url: e.target.value }))} placeholder="https://..." />
              <label style={labelStyle}> Total Marks</label>
              <input style={inputStyle} type="number" value={form.total_marks} onChange={e => setForm(p => ({ ...p, total_marks: e.target.value }))} placeholder="100" />
              <label style={labelStyle}>Description</label>
              <textarea style={{ ...inputStyle, height: '60px', resize: 'vertical' }} value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} />
              <div style={{ display: 'flex', gap: '0.75rem' }}><button onClick={resetForm} style={{ ...btnSecondary, padding: '7px 12px' }}>Cancel</button></div>
            </div>
          )}

          {loadError && <p role="alert" style={{ color: '#991b1b', background: '#fee2e2', padding: 10, borderRadius: 8 }}>{loadError} <button type="button" onClick={fetchData}>Retry</button></p>}
      {loading ? <div style={emptyState}>Loading...</div> : items.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {items.map(item => (
                <div key={item.id} style={{ background: 'white', borderRadius: '12px', padding: '1rem', boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
                    <div style={{ flex: 1 }}>
                      <p style={{ fontWeight: 700, color: '#1e293b', fontSize: '0.88rem' }}>{item.exam_name}</p>
                      {item.year && <p style={{ fontSize: '0.72rem', color: '#64748b' }}>Year: {item.year}</p>}
                    </div>
                    <div style={{ display: 'flex', flex: '0 0 auto', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 6, marginLeft: 'auto', maxWidth: '100%' }}>
                      <button onClick={() => handleEdit(item)} style={{ ...btnEdit, padding: '7px 10px', whiteSpace: 'nowrap', flexShrink: 0 }}>Edit</button>
                      <button onClick={() => handleDelete(item.id)} style={{ ...btnDelete, padding: '7px 10px', whiteSpace: 'nowrap', flexShrink: 0 }}>Delete</button>
                      <button onClick={() => { setSelectedPYP(item); resetQForm(); setShowQForm(true); fetchQuestions(item.id) }} style={{ background: '#172f68', color: '#fff', border: 'none', padding: '7px 10px', borderRadius: 8, cursor: 'pointer', fontSize: '0.72rem', fontWeight: 700, whiteSpace: 'nowrap', flexShrink: 0 }}>Add Question</button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : <div style={emptyState}><p style={{ fontSize: '2rem' }}></p><p>Koi PYP nahi</p></div>}
        </div>
      )}
    </div>
  )
}
