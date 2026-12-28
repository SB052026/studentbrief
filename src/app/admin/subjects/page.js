'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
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

export default function AdminSubjectsPage() {
  const [subjects, setSubjects] = useState([])
  const [topics, setTopics] = useState([])
  const [sections, setSections] = useState([])
  const [subsections, setSubsections] = useState([])
  const [loading, setLoading] = useState(true)
  const [showTestSection, setShowTestSection] = useState(false)
  const [tests, setTests] = useState([])
  const [testLoading, setTestLoading] = useState(false)
  const [showTestForm, setShowTestForm] = useState(false)
  const [testSaving, setTestSaving] = useState(false)
  const [testEditId, setTestEditId] = useState(null)
  const [testForm, setTestForm] = useState({ title: '', duration_minutes: '30', total_questions: '10', total_marks: '100', subject_id: '', topic_id: '', pdf_url: '', logo_url: '' })
  const [selectedTest, setSelectedTest] = useState(null)
  const [questions, setQuestions] = useState([])
  const [qLoading, setQLoading] = useState(false)
  const [showQForm, setShowQForm] = useState(false)
  const [qSaving, setQSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [qForm, setQForm] = useState({ question: '', option_a: '', option_b: '', option_c: '', option_d: '', correct_option: 'A', explanation: '', question_image: '', option_a_image: '', option_b_image: '', option_c_image: '', option_d_image: '' })
  const [activeTab, setActiveTab] = useState('subjects')
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [editId, setEditId] = useState(null)
  const [form, setForm] = useState({ name: '', icon: '', color: '#1a3c8f', subject_id: '', topic_id: '', section_id: '' })

  async function fetchTests() {
    setTestLoading(true)
    const supabase = createClient()
    const { data } = await supabase.from('mock_tests').select('*, mock_subjects(name)').eq('test_type', 'subject').order('created_at', { ascending: false })
    setTests(data || [])
    setTestLoading(false)
  }

  async function handleSaveTest() {
    if (!testForm.title) return alert('Title zaroori hai!')
    setTestSaving(true)
    const supabase = createClient()
    const data = {
      title: testForm.title,
      duration_minutes: parseInt(testForm.duration_minutes) || 30,
      total_questions: parseInt(testForm.total_questions) || 10,
      subject_id: testForm.subject_id || null,
      topic_id: testForm.topic_id || null,
      pdf_url: testForm.pdf_url || null,
      test_type: 'subject',
    }
    if (testEditId) await supabase.from('mock_tests').update(data).eq('id', testEditId)
    else await supabase.from('mock_tests').insert(data)
    await fetchTests()
    setTestForm({ title: '', duration_minutes: '30', total_questions: '10', total_marks: '100', subject_id: '', pdf_url: '', logo_url: '' })
    setTestEditId(null)
    setShowTestForm(false)
    setTestSaving(false)
  }

  async function handleDeleteTest(id) {
    if (!confirm('Delete karna chahte hain?')) return
    await createClient().from('mock_tests').delete().eq('id', id)
    await fetchTests()
  }

  async function fetchQuestions(testId) {
    setQLoading(true)
    try {
      const result = await questionBank({ kind: 'mock', action: 'list', parentId: testId })
      setQuestions(result.questions || [])
    } catch (error) {
      console.error('Question load failed:', error)
      alert(error.message)
      setQuestions([])
    }
    setQLoading(false)
  }

  async function uploadImage(file, field) {
    if (!file) return
    const validationError = validatePublicImageFile(file)
    if (validationError) { alert(validationError); return }
    setUploading(true)
    const supabase = createClient()
    const fileName = `${Date.now()}-${file.name.replace(/[^a-z0-9.]/gi, '_')}`
    const { error } = await supabase.storage.from('question-images').upload(fileName, file, { upsert: true })
    if (!error) {
      const { data } = supabase.storage.from('question-images').getPublicUrl(fileName)
      setQForm(p => ({ ...p, [field]: data.publicUrl }))
    }
    setUploading(false)
  }

  async function handleSaveQuestion() {
    if (!qForm.question && !qForm.question_image) return alert('Question ya image zaroori hai!')
    setQSaving(true)
    try {
      await questionBank({ kind: 'mock', action: 'create', parentId: selectedTest.id, question: qForm })
    } catch (error) {
      alert(error.message)
      setQSaving(false)
      return
    }
    await fetchQuestions(selectedTest.id)
    setQForm({ question: '', option_a: '', option_b: '', option_c: '', option_d: '', correct_option: 'A', explanation: '', question_image: '', option_a_image: '', option_b_image: '', option_c_image: '', option_d_image: '' })
    setShowQForm(false)
    setQSaving(false)
  }

  async function handleDeleteQuestion(id) {
    if (!confirm('Delete karna chahte hain?')) return
    try {
      await questionBank({ kind: 'mock', action: 'delete', id })
      await fetchQuestions(selectedTest.id)
    } catch (error) { alert(error.message) }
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
        if (!row.question) continue
        rows.push({
          question: row.question,
          option_a: row.option_a || '',
          option_b: row.option_b || '',
          option_c: row.option_c || '',
          option_d: row.option_d || '',
          correct_option: row.correct_option?.toUpperCase().trim() || 'A',
          explanation: row.explanation || null,
        })
      }
      try {
        const result = rows.length
          ? await questionBank({ kind: 'mock', action: 'bulk_create', parentId: selectedTest.id, questions: rows })
          : { inserted: 0 }
        await fetchQuestions(selectedTest.id)
        alert(`${result.inserted} questions upload ho gaye!`)
      } catch (error) { alert(error.message) }
    }
    reader.readAsText(file, 'UTF-8')
  }

  async function fetchAll() {
    const supabase = createClient()
    const [{ data: s }, { data: t }, { data: sec }, { data: sub }] = await Promise.all([
      supabase.from('mock_subjects').select('*').order('name'),
      supabase.from('mock_topics').select('*, mock_subjects(name)').order('name'),
      supabase.from('mock_sections').select('*, mock_topics(name)').order('name'),
      supabase.from('mock_subsections').select('*, mock_sections(name)').order('name'),
    ])
    setSubjects(s || [])
    setTopics(t || [])
    setSections(sec || [])
    setSubsections(sub || [])
    setLoading(false)
  }

  useEffect(() => { fetchAll() }, [])

  function resetForm() {
    setForm({ name: '', icon: '', color: '#1a3c8f', subject_id: '', topic_id: '', section_id: '' })
    setEditId(null)
    setShowForm(false)
  }

  async function handleSave() {
    if (!form.name) return alert('Name zaroori hai!')
    setSaving(true)
    const supabase = createClient()
    const d = { name: form.name, icon: form.icon || '', color: form.color }
    if (editId) await supabase.from('mock_subjects').update(d).eq('id', editId)
    else await supabase.from('mock_subjects').insert(d)
    await fetchAll()
    resetForm()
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
    { key: 'subjects', label: ' Subjects' },
  ]

  const tableMap = { subjects: 'mock_subjects' }
  const currentData = subjects

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
        <h1 style={pageTitle}> Subject Mock</h1>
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



          <label style={labelStyle}>Name *</label>
          <input style={inputStyle} value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} placeholder="Name likhein..." />
          <label style={labelStyle}>Icon (Emoji)</label>
          <input style={inputStyle} value={form.icon?.replace(/[\p{Extended_Pictographic}\p{Regional_Indicator}\uFE0F\u200D]/gu, '') || ''} onChange={e => setForm(p => ({ ...p, icon: e.target.value.replace(/[\p{Extended_Pictographic}\p{Regional_Indicator}\uFE0F\u200D]/gu, '') }))} placeholder="Optional text label" />
          <label style={labelStyle}>Color</label>
          <input style={{ ...inputStyle, padding: '6px', height: '44px' }} type="color" value={form.color} onChange={e => setForm(p => ({ ...p, color: e.target.value }))} />
          <div style={{ display: 'flex', gap: '0.75rem' }}>
            <button onClick={handleSave} disabled={saving} style={{ ...btnPrimary, flex: 1 }}>{saving ? 'Saving...' : editId ? 'Update' : 'Save'}</button>
            <button onClick={resetForm} style={{ ...btnSecondary, flex: 1 }}>Cancel</button>
          </div>
        </div>
      )}

      {loading ? <div style={emptyState}>Loading...</div> : currentData.length > 0 ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          {currentData.map(item => (
            <div key={item.id} style={{ background: 'white', borderRadius: '12px', padding: '1rem', boxShadow: '0 2px 8px rgba(0,0,0,0.06)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span aria-hidden="true" style={{ fontSize: '1rem', fontWeight: 800 }}>{item.name?.trim()?.slice(0, 1)?.toUpperCase() || 'S'}</span>
                <div>
                  <p style={{ fontWeight: 700, color: '#1e293b', fontSize: '0.88rem' }}>{item.name}</p>
                  <p style={{ fontSize: '0.7rem', color: '#94a3b8' }}>
                    {item.mock_subjects?.name && `${item.mock_subjects.name}  `}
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
    {/* Questions View */}
    {selectedTest && (
      <div style={{ marginTop: '2rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <div>
            <button onClick={() => { setSelectedTest(null); setQuestions([]) }} style={{ background: 'none', border: 'none', color: '#1a3c8f', cursor: 'pointer', fontWeight: 700, fontFamily: 'Poppins, sans-serif', fontSize: '0.85rem' }}> Back</button>
            <h2 style={{ fontSize: '1.1rem', fontWeight: 900, color: '#1a3c8f', marginBottom: 0 }}>{selectedTest.title}</h2>
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <label style={{ background: '#16a34a', color: 'white', border: 'none', padding: '8px 14px', borderRadius: '10px', cursor: 'pointer', fontSize: '0.78rem', fontWeight: 700, fontFamily: 'Poppins, sans-serif' }}>
               CSV Upload
              <input type="file" accept=".csv" onChange={handleCSVUpload} style={{ display: 'none' }} />
            </label>
            <button onClick={() => setShowQForm(true)} style={{ background: '#f97316', color: 'white', border: 'none', padding: '8px 16px', borderRadius: '10px', cursor: 'pointer', fontSize: '0.8rem', fontWeight: 700, fontFamily: 'Poppins, sans-serif' }}>+ Question</button>
          </div>
        </div>

        {showQForm && (
          <div style={{ background: 'white', borderRadius: '12px', padding: '1.25rem', boxShadow: '0 2px 8px rgba(0,0,0,0.06)', marginBottom: '1rem' }}>
            <h3 style={{ fontWeight: 800, color: '#1a3c8f', marginBottom: '1rem', fontSize: '0.95rem' }}>Naya Question</h3>

            <label style={labelStyle}>Question</label>
            <textarea style={{ ...inputStyle, height: '70px', resize: 'vertical' }} value={qForm.question} onChange={e => setQForm(p => ({ ...p, question: e.target.value }))} placeholder="Question text (ya sirf image upload karo)" />
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '0.6rem' }}>
              <label style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: 600 }}> Question Image:</label>
              <input type="file" accept={PUBLIC_IMAGE_ACCEPT} onChange={e => uploadImage(e.target.files[0], 'question_image')} style={{ fontSize: '0.7rem' }} />
              {qForm.question_image && <img src={qForm.question_image} alt="Q" style={{ width: '40px', height: '40px', objectFit: 'cover', borderRadius: '6px' }} />}
            </div>

            {['a','b','c','d'].map(opt => (
              <div key={opt}>
                <label style={labelStyle}>Option {opt.toUpperCase()}</label>
                <input style={inputStyle} value={qForm[`option_${opt}`]} onChange={e => setQForm(p => ({ ...p, [`option_${opt}`]: e.target.value }))} placeholder={`Option ${opt.toUpperCase()} text`} />
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '0.6rem' }}>
                  <label style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: 600 }}> Option {opt.toUpperCase()} Image:</label>
                  <input type="file" accept={PUBLIC_IMAGE_ACCEPT} onChange={e => uploadImage(e.target.files[0], `option_${opt}_image`)} style={{ fontSize: '0.7rem' }} />
                  {qForm[`option_${opt}_image`] && <img src={qForm[`option_${opt}_image`]} alt={opt} style={{ width: '40px', height: '40px', objectFit: 'cover', borderRadius: '6px' }} />}
                </div>
              </div>
            ))}

            <label style={labelStyle}>Correct Option</label>
            <select value={qForm.correct_option} onChange={e => setQForm(p => ({ ...p, correct_option: e.target.value }))} style={inputStyle}>
              {['A','B','C','D'].map(o => <option key={o} value={o}>{o}</option>)}
            </select>

            <label style={labelStyle}>Explanation</label>
            <textarea style={{ ...inputStyle, height: '60px', resize: 'vertical' }} value={qForm.explanation} onChange={e => setQForm(p => ({ ...p, explanation: e.target.value }))} />

            {uploading && <p style={{ fontSize: '0.72rem', color: '#1a3c8f', fontWeight: 600, marginBottom: '0.5rem' }}> Image upload ho rahi hai...</p>}

            <div style={{ display: 'flex', gap: '0.75rem' }}>
              <button onClick={handleSaveQuestion} disabled={qSaving || uploading} style={{ ...btnPrimary, flex: 1 }}>{qSaving ? 'Saving...' : 'Save'}</button>
              <button onClick={() => { setShowQForm(false); setQForm({ question: '', option_a: '', option_b: '', option_c: '', option_d: '', correct_option: 'A', explanation: '', question_image: '', option_a_image: '', option_b_image: '', option_c_image: '', option_d_image: '' }) }} style={{ ...btnSecondary, flex: 1 }}>Cancel</button>
            </div>
          </div>
        )}

        <p style={{ fontSize: '0.78rem', color: '#64748b', marginBottom: '0.75rem' }}>Total: {questions.length} questions</p>
        {qLoading ? <p style={{ textAlign: 'center', color: '#94a3b8' }}>Loading...</p> : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {questions.map((q, i) => (
              <div key={q.id} style={{ background: 'white', borderRadius: '12px', padding: '0.875rem', boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem' }}>
                  <div style={{ flex: 1 }}>
                    <p style={{ fontWeight: 600, color: '#1e293b', fontSize: '0.82rem' }}>Q{i+1}. {q.question}</p>
                    {q.question_image && <img src={q.question_image} alt="Q" style={{ width: '80px', height: '60px', objectFit: 'cover', borderRadius: '6px', marginTop: '4px' }} />}
                    <p style={{ fontSize: '0.7rem', color: '#16a34a', marginTop: '4px', fontWeight: 600 }}>✓ {q.correct_option}</p>
                  </div>
                  <button onClick={() => handleDeleteQuestion(q.id)} style={btnDelete}>Delete</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    )}

    {/* Subject Mock Tests Section */}
    <div style={{ marginTop: '2rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
        <h2 style={{ fontSize: '1.1rem', fontWeight: 900, color: '#1a3c8f' }}> Subject Mock Tests</h2>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button onClick={() => { setShowTestSection(!showTestSection); if(!showTestSection) fetchTests() }} style={{ background: '#dbeafe', color: '#1e40af', border: 'none', padding: '8px 14px', borderRadius: '10px', cursor: 'pointer', fontSize: '0.78rem', fontWeight: 700, fontFamily: 'Poppins, sans-serif' }}>
            {showTestSection ? 'Hide Tests' : 'Show Tests'}
          </button>
          {showTestSection && <button onClick={() => setShowTestForm(true)} style={{ background: '#f97316', color: 'white', border: 'none', padding: '8px 16px', borderRadius: '10px', cursor: 'pointer', fontSize: '0.8rem', fontWeight: 700, fontFamily: 'Poppins, sans-serif' }}>+ New Test</button>}
        </div>
      </div>

      {showTestSection && (
        <div>
          {showTestForm && (
            <div style={{ background: 'white', borderRadius: '12px', padding: '1.25rem', boxShadow: '0 2px 8px rgba(0,0,0,0.06)', marginBottom: '1rem' }}>
              <h3 style={{ fontWeight: 800, color: '#1a3c8f', marginBottom: '1rem', fontSize: '0.95rem' }}>{testEditId ? 'Edit Test' : 'Naya Subject Mock Test'}</h3>
              <label style={labelStyle}> Test Title *</label>
              <input style={inputStyle} value={testForm.title} onChange={e => setTestForm(p => ({ ...p, title: e.target.value }))} placeholder="e.g. GS History Test 1" />
              <label style={labelStyle}> Subject</label>
              <select style={inputStyle} value={testForm.subject_id} onChange={e => setTestForm(p => ({ ...p, subject_id: e.target.value, topic_id: '' }))}>
                <option value="">Subject Select Karo</option>
                {subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
              <label style={labelStyle}> Topic (for performance analysis)</label>
              <select style={inputStyle} value={testForm.topic_id} onChange={e => setTestForm(p => ({ ...p, topic_id: e.target.value }))}>
                <option value="">Topic not mapped</option>
                {topics.filter(topic => !testForm.subject_id || topic.subject_id === testForm.subject_id).map(topic => <option key={topic.id} value={topic.id}>{topic.name}</option>)}
              </select>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                <div>
                  <label style={labelStyle}> Duration (min)</label>
                  <input style={inputStyle} type="number" value={testForm.duration_minutes} onChange={e => setTestForm(p => ({ ...p, duration_minutes: e.target.value }))} />
                </div>
                <div>
                  <label style={labelStyle}> Questions</label>
                  <input style={inputStyle} type="number" value={testForm.total_questions} onChange={e => setTestForm(p => ({ ...p, total_questions: e.target.value }))} />
                </div>
              </div>
              <label style={labelStyle}> Total Marks</label>
              <input style={inputStyle} type="number" value={testForm.total_marks} onChange={e => setTestForm(p => ({ ...p, total_marks: e.target.value }))} placeholder="100" />
              <label style={labelStyle}> Test Logo (Optional)</label>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '0.6rem' }}>
                <input type="file" accept={PUBLIC_IMAGE_ACCEPT} style={{ flex: 1, fontSize: '0.78rem' }}
                  onChange={async e => {
                    const file = e.target.files[0]; if (!file) return
                    const validationError = validatePublicImageFile(file)
                    if (validationError) { alert(validationError); e.target.value = ''; return }
                    const supabase = createClient()
                    const fileName = Date.now() + '-' + file.name.replace(/[^a-z0-9.]/gi, '_')
                    const { error } = await supabase.storage.from('question-images').upload(fileName, file, { upsert: true })
                    if (!error) { const { data } = supabase.storage.from('question-images').getPublicUrl(fileName); setTestForm(p => ({ ...p, logo_url: data.publicUrl })) }
                  }}
                />
                {testForm.logo_url && <img src={testForm.logo_url} alt="logo" style={{ width: '40px', height: '40px', borderRadius: '8px', objectFit: 'cover' }} />}
              </div>
              <label style={labelStyle}> PDF Link (Optional)</label>
              <input style={inputStyle} value={testForm.pdf_url} onChange={e => setTestForm(p => ({ ...p, pdf_url: e.target.value }))} placeholder="https://..." />
              <div style={{ display: 'flex', gap: '0.75rem' }}>
                <button onClick={handleSaveTest} disabled={testSaving} style={{ ...btnPrimary, flex: 1 }}>{testSaving ? 'Saving...' : testEditId ? 'Update' : 'Save'}</button>
                <button onClick={() => { setShowTestForm(false); setTestEditId(null); setTestForm({ title: '', duration_minutes: '30', total_questions: '10', subject_id: '', pdf_url: '' }) }} style={{ ...btnSecondary, flex: 1 }}>Cancel</button>
              </div>
            </div>
          )}

          {testLoading ? <p style={{ textAlign: 'center', color: '#94a3b8' }}>Loading...</p> : tests.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {tests.map(test => (
                <div key={test.id} style={{ background: 'white', borderRadius: '12px', padding: '0.875rem', boxShadow: '0 2px 8px rgba(0,0,0,0.06)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
                  <div style={{ flex: 1 }}>
                    <p style={{ fontWeight: 700, color: '#1e293b', fontSize: '0.88rem' }}>{test.title}</p>
                    <p style={{ fontSize: '0.7rem', color: '#64748b' }}>{test.mock_subjects?.name} • {test.total_questions} Q • {test.duration_minutes} min</p>
                  </div>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button onClick={() => { setSelectedTest(test); fetchQuestions(test.id) }} style={{ background: '#ede9fe', color: '#5b21b6', border: 'none', padding: '6px 12px', borderRadius: '8px', cursor: 'pointer', fontSize: '0.72rem', fontWeight: 700, fontFamily: 'Poppins, sans-serif' }}>Questions</button>
                    <button onClick={() => { setTestForm({ title: test.title, duration_minutes: String(test.duration_minutes), total_questions: String(test.total_questions), subject_id: test.subject_id || '', topic_id: test.topic_id || '', pdf_url: test.pdf_url || '' }); setTestEditId(test.id); setShowTestForm(true) }} style={btnEdit}>Edit</button>
                    <button onClick={() => handleDeleteTest(test.id)} style={btnDelete}>Delete</button>
                  </div>
                </div>
              ))}
            </div>
          ) : <p style={{ textAlign: 'center', color: '#94a3b8', padding: '1rem' }}>Koi subject mock test nahi</p>}
        </div>
      )}
    </div>
    </div>
  )
}
