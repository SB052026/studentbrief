'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import DepartmentMultiSelect from '@/components/admin/DepartmentMultiSelect'
import { PUBLIC_IMAGE_ACCEPT, validatePublicImageFile } from '@/lib/imageUpload'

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

export default function AdminMockTestPage() {
  const [tests, setTests] = useState([])
  const [questions, setQuestions] = useState([])
  const [loading, setLoading] = useState(true)
  const [showTestForm, setShowTestForm] = useState(false)
  const [showQForm, setShowQForm] = useState(false)
  const [selectedTest, setSelectedTest] = useState(null)
  const [saving, setSaving] = useState(false)
  const [editId, setEditId] = useState(null)
  const [departmentIds, setDepartmentIds] = useState([])
  const [mockCategories, setMockCategories] = useState([])
  const [mockSubcategories, setMockSubcategories] = useState([])
  const [testForm, setTestForm] = useState({ title: '', exam_slug: '', duration_minutes: '30', total_questions: '10', total_marks: '100', mock_category_id: '', mock_subcategory_id: '', pdf_url: '', test_type: 'category', negative_marking: '0', cut_off: { General: '', OBC: '', SC: '', ST: '', EWS: '' }, logo_url: '' })
  const [qForm, setQForm] = useState({ question: '', option_a: '', option_b: '', option_c: '', option_d: '', correct_option: 'A', explanation: '', question_image: '', option_a_image: '', option_b_image: '', option_c_image: '', option_d_image: '' })
  const [uploading, setUploading] = useState(false)

  async function fetchTests() {
    const supabase = createClient()
    const { data } = await supabase.from('mock_tests').select('*').eq('test_type', 'category').order('created_at', { ascending: false })
    setTests(data || [])
    const { data: mcats } = await supabase.from('mock_categories').select('*').order('name')
    setMockCategories(mcats || [])
    setLoading(false)
  }

  async function fetchMockSubcategories(categoryId) {
    const supabase = createClient()
    const { data } = await supabase.from('mock_subcategories').select('*').eq('category_id', categoryId).order('name')
    setMockSubcategories(data || [])
  }

  async function fetchQuestions(testId) {
    try {
      const result = await questionBank({ kind: 'mock', action: 'list', parentId: testId })
      setQuestions(result.questions || [])
    } catch (error) { alert(error.message); setQuestions([]) }
  }

  useEffect(() => { fetchTests() }, [])

  async function handleSaveTest() {
    if (!testForm.title) return alert('Title zaroori hai!')
    setSaving(true)
    const supabase = createClient()
    const selectedDepartments = [...new Set(departmentIds)]
    if (!selectedDepartments.length) { alert('Kam se kam ek department select karein.'); setSaving(false); return }
    const data = {
      title: testForm.title.trim(),
      exam_slug: testForm.exam_slug.trim().toLowerCase().replace(/[\s-]+/g, '_') || null,
      duration_minutes: Math.max(1, Math.min(600, parseInt(testForm.duration_minutes, 10) || 30)),
      total_questions: Math.max(1, parseInt(testForm.total_questions, 10) || 10),
      mock_category_id: testForm.mock_category_id || null,
      mock_subcategory_id: testForm.mock_subcategory_id || null,
      pdf_url: testForm.pdf_url || null,
      test_type: 'category',
      negative_marking: Math.max(0, parseFloat(testForm.negative_marking) || 0),
      cut_off: testForm.cut_off || {},
      total_marks: Math.max(1, parseInt(testForm.total_marks, 10) || 100),
      logo_url: testForm.logo_url || null,
    }
    try {
      const saveResult = editId
        ? await supabase.from('mock_tests').update(data).eq('id', editId).select('id').single()
        : await supabase.from('mock_tests').insert(data).select('id').single()
      if (saveResult.error) throw saveResult.error
      const savedId = editId || saveResult.data?.id
      if (!savedId) throw new Error('Saved mock test ID nahi mila.')
      const { error: clearMapError } = await supabase.from('mock_test_department_map').delete().eq('mock_test_id', savedId)
      if (clearMapError) throw clearMapError
      const { error: mapError } = await supabase.from('mock_test_department_map').insert(selectedDepartments.map((job_category_id) => ({ mock_test_id: savedId, job_category_id })))
      if (mapError) throw mapError
      await fetchTests()
      setTestForm({ title: '', exam_slug: '', duration_minutes: '30', total_questions: '10', total_marks: '100', mock_category_id: '', mock_subcategory_id: '', pdf_url: '', test_type: 'category', negative_marking: '0', cut_off: { General: '', OBC: '', SC: '', ST: '', EWS: '' }, logo_url: '' })
      setDepartmentIds([])
      setEditId(null)
      setShowTestForm(false)
    } catch (error) {
      alert('Save nahi hua: ' + (error?.message || 'Unknown error'))
    } finally {
      setSaving(false)
    }
  }

  async function handleEditTest(test) {
    const { data: mappings, error } = await createClient().from('mock_test_department_map').select('job_category_id').eq('mock_test_id', test.id)
    if (error) { alert('Department mapping load nahi hui: ' + error.message); return }
    setDepartmentIds((mappings || []).map((row) => row.job_category_id))
    setTestForm({
      title: test.title || '',
      exam_slug: test.exam_slug || '',
      duration_minutes: String(test.duration_minutes || 30),
      total_questions: String(test.total_questions || 10),
      total_marks: String(test.total_marks || 100),
      mock_category_id: test.mock_category_id || '',
      mock_subcategory_id: test.mock_subcategory_id || '',
      pdf_url: test.pdf_url || '',
      test_type: 'category',
      negative_marking: String(test.negative_marking ?? 0),
      cut_off: test.cut_off || { General: '', OBC: '', SC: '', ST: '', EWS: '' },
      logo_url: test.logo_url || '',
    })
    if (test.mock_category_id) await fetchMockSubcategories(test.mock_category_id)
    else setMockSubcategories([])
    setEditId(test.id)
    setShowTestForm(true)
  }

  async function handleDeleteTest(id) {
    if (!confirm('Kya aap sure hain? Saare questions bhi delete ho jayenge!')) return
    try {
      await questionBank({ kind: 'mock', action: 'delete_by_parent', parentId: id })
    } catch (error) { alert(error.message); return }
    const supabase = createClient()
    await supabase.from('mock_tests').delete().eq('id', id)
    if (selectedTest?.id === id) { setSelectedTest(null); setQuestions([]) }
    await fetchTests()
  }

  async function uploadImage(file, field) {
    if (!file) return
    const validationError = validatePublicImageFile(file)
    if (validationError) { alert(validationError); return }
    setUploading(true)
    const supabase = createClient()
    const fileName = `${Date.now()}-${file.name.replace(/[^a-z0-9.]/gi, '_')}`
    const { data, error } = await supabase.storage.from('question-images').upload(fileName, file, { upsert: true })
    if (!error) {
      const { data: urlData } = supabase.storage.from('question-images').getPublicUrl(fileName)
      setQForm(p => ({ ...p, [field]: urlData.publicUrl }))
    }
    setUploading(false)
  }

  async function handleSaveQuestion() {
    if (!qForm.question || !qForm.option_a || !qForm.option_b || !qForm.option_c || !qForm.option_d) return alert('Saare fields zaroori hain!')
    setSaving(true)
    try {
      await questionBank({ kind: 'mock', action: 'create', parentId: selectedTest.id, question: qForm })
    } catch (error) { alert(error.message); setSaving(false); return }
    await fetchQuestions(selectedTest.id)
    setQForm({ question: '', option_a: '', option_b: '', option_c: '', option_d: '', correct_option: 'A', explanation: '' })
    setShowQForm(false)
    setSaving(false)
  }

  async function handleDeleteQuestion(id) {
    if (!confirm('Question delete karein?')) return
    try {
      await questionBank({ kind: 'mock', action: 'delete', id })
      await fetchQuestions(selectedTest.id)
    } catch (error) { alert(error.message) }
  }

  function normalizeCSVHeader(value) {
    return String(value || '')
      .replace(/^\uFEFF/, '')
      .trim()
      .replace(/[\s-]+/g, '_')
      .toLowerCase()
  }

  function parseCSVLine(line = '') {
    const result = []
    let current = ''
    let inQuotes = false

    for (let i = 0; i < line.length; i++) {
      const char = line[i]
      if (char === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"'
          i++
        } else {
          inQuotes = !inQuotes
        }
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

  function getCSVValue(row, keys) {
    for (const key of keys) {
      if (row[key] !== undefined && row[key] !== null) {
        return String(row[key]).trim()
      }
    }
    return ''
  }

  async function handleCSVUpload(e, testId) {
    const file = e.target.files[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = async (evt) => {
      const text = String(evt.target.result || '')
      const lines = text.replace(/\r\n/g, '\n').split('\n').filter(line => line.trim())

      if (!lines.length) {
        alert('CSV file empty hai!')
        return
      }

      const rawHeaders = parseCSVLine(lines[0])
      const rows = []

      for (let i = 1; i < lines.length; i++) {
        const values = parseCSVLine(lines[i])
        const row = {}

        rawHeaders.forEach((header, idx) => {
          const key = normalizeCSVHeader(header)
          if (!key) return
          row[key] = (values[idx] ?? '').replace(/\r/g, '').trim()
        })

        const question = getCSVValue(row, ['question'])
        const optionA = getCSVValue(row, ['option_a', 'optiona'])
        const optionB = getCSVValue(row, ['option_b', 'optionb'])
        const optionC = getCSVValue(row, ['option_c', 'optionc'])
        const optionD = getCSVValue(row, ['option_d', 'optiond'])
        const correctOption = getCSVValue(row, ['correct_option', 'correctoption']).toUpperCase().trim()

        if (!question || !optionA || !optionB || !optionC || !optionD || !correctOption) continue

        rows.push({
          question,
          option_a: optionA,
          option_b: optionB,
          option_c: optionC,
          option_d: optionD,
          correct_option: correctOption,
          explanation: getCSVValue(row, ['explanation']) || null,
        })
      }

      try {
        const result = rows.length
          ? await questionBank({ kind: 'mock', action: 'bulk_create', parentId: testId, questions: rows })
          : { inserted: 0 }
        await fetchQuestions(testId)
        if (result.inserted === 0) {
          alert('CSV headers ya data match nahi kar raha. Please use: question, option_a, option_b, option_c, option_d, correct_option, explanation')
        } else {
          alert(result.inserted + ' questions upload ho gaye!')
        }
      } catch (error) { alert(error.message) }
    }

    reader.readAsText(file, 'UTF-8')
  }

  const labelStyle = { display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#475569', marginBottom: '4px' }
  const inputStyle = { width: '100%', padding: '10px 14px', borderRadius: '10px', border: '1.5px solid #e2e8f0', fontSize: '0.875rem', fontFamily: 'Poppins, sans-serif', outline: 'none', boxSizing: 'border-box', marginBottom: '0.6rem' }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
        <h1 style={{ fontSize: '1.3rem', fontWeight: 900, color: '#1a3c8f' }}> Mock Tests</h1>
        <button onClick={() => {
          setEditId(null)
          setDepartmentIds([])
          setTestForm({ title: '', exam_slug: '', duration_minutes: '30', total_questions: '10', total_marks: '100', mock_category_id: '', mock_subcategory_id: '', pdf_url: '', test_type: 'category', negative_marking: '0', cut_off: { General: '', OBC: '', SC: '', ST: '', EWS: '' }, logo_url: '' })
          setMockSubcategories([])
          setShowTestForm(true)
        }} style={{ background: 'linear-gradient(135deg, #f97316, #fb923c)', color: 'white', border: 'none', padding: '8px 16px', borderRadius: '10px', cursor: 'pointer', fontWeight: 700, fontFamily: 'Poppins, sans-serif' }}>
          + New Test
        </button>
      </div>

      {showTestForm && (
        <div style={{ background: 'white', borderRadius: '16px', padding: '1.5rem', boxShadow: '0 4px 20px rgba(0,0,0,0.08)', marginBottom: '1.5rem' }}>
          <h2 style={{ fontWeight: 800, color: '#1a3c8f', marginBottom: '1rem', fontSize: '1rem' }}>{editId ? 'Edit Mock Test' : 'Naya Mock Test'}</h2>

          <label style={labelStyle}> Test Title *</label>
          <input style={inputStyle} value={testForm.title} onChange={e => setTestForm(p => ({ ...p, title: e.target.value }))} placeholder="e.g. SSC GD Full Test 1" />
          <label style={labelStyle}>Exam Slug (e.g. ssc_cgl)</label>
          <input style={inputStyle} value={testForm.exam_slug} onChange={e => setTestForm(p => ({ ...p, exam_slug: e.target.value }))} placeholder="ssc_cgl" />
          <DepartmentMultiSelect value={departmentIds} onChange={setDepartmentIds} />

          <label style={labelStyle}> Test Logo (Optional)</label>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '0.6rem' }}>
            <input
              type="file"
              accept={PUBLIC_IMAGE_ACCEPT}
              style={{ flex: 1, fontSize: '0.78rem' }}
              onChange={async e => {
                const file = e.target.files[0]
                if (!file) return
                const validationError = validatePublicImageFile(file)
                if (validationError) { alert(validationError); e.target.value = ''; return }
                const { createClient } = await import('@/lib/supabase/client')
                const supabase = createClient()
                const fileName = Date.now() + '-' + file.name.replace(/[^a-z0-9.]/gi, '_')
                const { error } = await supabase.storage.from('question-images').upload(fileName, file, { upsert: true })
                if (!error) {
                  const { data } = supabase.storage.from('question-images').getPublicUrl(fileName)
                  setTestForm(p => ({ ...p, logo_url: data.publicUrl }))
                }
              }}
            />
            {testForm.logo_url && <img src={testForm.logo_url} alt="logo" style={{ width: '40px', height: '40px', borderRadius: '8px', objectFit: 'cover' }} />}
          </div>
          <label style={labelStyle}> PDF Link (Optional - Download ke liye)</label>
          <input style={inputStyle} value={testForm.pdf_url || ''} onChange={e => setTestForm(p => ({ ...p, pdf_url: e.target.value }))} placeholder="https://... (PDF link)" />

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
            <div>
              <label style={labelStyle}> Duration (minutes)</label>
              <input style={inputStyle} type="number" value={testForm.duration_minutes} onChange={e => setTestForm(p => ({ ...p, duration_minutes: e.target.value }))} placeholder="30" />
            </div>
            <div>
              <label style={labelStyle}> Total Questions</label>
              <input style={inputStyle} type="number" value={testForm.total_questions} onChange={e => setTestForm(p => ({ ...p, total_questions: e.target.value }))} placeholder="10" />
            </div>
            <div>
              <label style={labelStyle}> Total Marks</label>
              <input style={inputStyle} type="number" value={testForm.total_marks} onChange={e => setTestForm(p => ({ ...p, total_marks: e.target.value }))} placeholder="100" />
            </div>
          </div>

          <label style={labelStyle}> Category *</label>
          <select style={inputStyle} value={testForm.mock_category_id} onChange={e => { setTestForm(p => ({ ...p, mock_category_id: e.target.value, mock_subcategory_id: '' })); if(e.target.value){ fetchMockSubcategories(e.target.value) } else { setMockSubcategories([]) } }}>
            <option value="">Category Select Karo (Railway, SSC, Army...)</option>
            {mockCategories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>

          {mockSubcategories.length > 0 && (
            <>
              <label style={labelStyle}> Sub-Category *</label>
              <select style={inputStyle} value={testForm.mock_subcategory_id} onChange={e => setTestForm(p => ({ ...p, mock_subcategory_id: e.target.value }))}>
                <option value="">Sub-Category Select Karo (RRB Group D, SSC GD...)</option>
                {mockSubcategories.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </>
          )}
          <label style={labelStyle}> Negative Marking</label>
          <select style={inputStyle} value={testForm.negative_marking} onChange={e => setTestForm(p => ({ ...p, negative_marking: e.target.value }))}>
            <option value="0">No Negative Marking</option>
            <option value="0.25">-0.25 per wrong answer</option>
            <option value="0.33">-0.33 per wrong answer</option>
            <option value="0.5">-0.5 per wrong answer</option>
            <option value="1">-1 per wrong answer</option>
          </select>

          <label style={labelStyle}> Last Cut Off (Category Wise)</label>
          <div style={{ background: '#f8fafc', borderRadius: '10px', padding: '0.75rem', border: '1.5px solid #e2e8f0', marginBottom: '0.6rem' }}>
            {['General', 'OBC', 'SC', 'ST', 'EWS'].map(cat => (
              <div key={cat} style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                <label style={{ fontSize: '0.75rem', fontWeight: 700, color: '#374151', width: '70px', flexShrink: 0 }}>{cat}:</label>
                <input
                  style={{ ...inputStyle, marginBottom: 0, flex: 1 }}
                  type="number"
                  value={testForm.cut_off[cat] || ''}
                  onChange={e => setTestForm(p => ({ ...p, cut_off: { ...p.cut_off, [cat]: e.target.value } }))}
                  placeholder={cat + ' cut off marks'}
                />
              </div>
            ))}
          </div>

          <div style={{ display: 'flex', gap: '0.75rem' }}>
            <button onClick={handleSaveTest} disabled={saving} style={{ flex: 1, background: '#1a3c8f', color: 'white', border: 'none', padding: '12px', borderRadius: '10px', cursor: 'pointer', fontWeight: 700, fontFamily: 'Poppins, sans-serif' }}>
              {saving ? 'Saving...' : 'Save Karo'}
            </button>
            <button onClick={() => setShowTestForm(false)} style={{ flex: 1, background: '#f1f5f9', color: '#64748b', border: 'none', padding: '12px', borderRadius: '10px', cursor: 'pointer', fontWeight: 700, fontFamily: 'Poppins, sans-serif' }}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {loading ? <div style={{ textAlign: 'center', padding: '3rem', color: '#94a3b8' }}>Loading...</div> : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          {tests.map(test => (
            <div key={test.id} style={{ background: 'white', borderRadius: '12px', padding: '1rem', boxShadow: '0 2px 12px rgba(0,0,0,0.06)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: selectedTest?.id === test.id ? '1rem' : 0 }}>
                <div>
                  <h3 style={{ fontWeight: 700, color: '#1e293b', fontSize: '0.9rem' }}>{test.title}</h3>
                  <p style={{ fontSize: '0.72rem', color: '#64748b' }}> {test.duration_minutes} min •  {test.total_questions} questions</p>
                </div>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button onClick={() => handleEditTest(test)} style={{ background: '#f1f5f9', color: '#334155', border: 'none', padding: '6px 10px', borderRadius: '8px', cursor: 'pointer', fontWeight: 700, fontSize: '0.72rem' }}>Edit</button>
                  <button onClick={() => { setSelectedTest(test); fetchQuestions(test.id) }} style={{ background: '#dbeafe', color: '#1e40af', border: 'none', padding: '6px 10px', borderRadius: '8px', cursor: 'pointer', fontWeight: 700, fontSize: '0.72rem' }}>
                    {selectedTest?.id === test.id ? 'Close' : 'Questions'}
                  </button>
                  <button onClick={() => handleDeleteTest(test.id)} style={{ background: '#fee2e2', color: '#991b1b', border: 'none', padding: '6px 10px', borderRadius: '8px', cursor: 'pointer', fontWeight: 700, fontSize: '0.72rem' }}>
                    Delete
                  </button>
                </div>
              </div>

              {selectedTest?.id === test.id && (
                <div style={{ borderTop: '1px solid #f1f5f9', paddingTop: '1rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                    <p style={{ fontWeight: 700, color: '#1a3c8f', fontSize: '0.85rem' }}>Questions ({questions.length})</p>
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                      <button onClick={() => setShowQForm(!showQForm)} style={{ background: '#dcfce7', color: '#166534', border: 'none', padding: '5px 10px', borderRadius: '8px', cursor: 'pointer', fontWeight: 700, fontSize: '0.72rem' }}>
                        {showQForm ? 'Hide Form' : 'Add Question'}
                      </button>
                      <label style={{ background: '#dbeafe', color: '#1e40af', border: 'none', padding: '5px 10px', borderRadius: '8px', cursor: 'pointer', fontSize: '0.72rem', fontWeight: 700, fontFamily: 'Poppins, sans-serif' }}>
                         CSV Upload
                        <input type="file" accept=".csv" style={{ display: 'none' }} onChange={e => handleCSVUpload(e, test.id)} />
                      </label>
                    </div>
                  </div>

                  {showQForm && (
                    <div style={{ background: '#f8fafc', borderRadius: '12px', padding: '1rem', marginBottom: '0.75rem' }}>
                      <label style={{ fontSize: '0.72rem', fontWeight: 700, color: '#475569' }}>Question *</label>
                      <textarea style={{ ...inputStyle, height: '70px', resize: 'vertical' }} value={qForm.question} onChange={e => setQForm(p => ({ ...p, question: e.target.value }))} placeholder="Question text likhein..." />
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '0.6rem' }}>
                        <label style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: 600 }}> Question Image:</label>
                        <input type="file" accept={PUBLIC_IMAGE_ACCEPT} onChange={e => uploadImage(e.target.files[0], 'question_image')} style={{ fontSize: '0.7rem' }} />
                        {qForm.question_image && <img src={qForm.question_image} alt="Q" style={{ width: '40px', height: '40px', objectFit: 'cover', borderRadius: '6px' }} />}
                      </div>

                      <label style={{ fontSize: '0.72rem', fontWeight: 700, color: '#475569' }}>Option A *</label>
                      <input style={inputStyle} value={qForm.option_a} onChange={e => setQForm(p => ({ ...p, option_a: e.target.value }))} placeholder="Option A text (khali chhod sakte hain agar image ho)" />
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '0.6rem' }}>
                        <label style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: 600 }}> Option A Image:</label>
                        <input type="file" accept={PUBLIC_IMAGE_ACCEPT} onChange={e => uploadImage(e.target.files[0], 'option_a_image')} style={{ fontSize: '0.7rem' }} />
                        {qForm.option_a_image && <img src={qForm.option_a_image} alt="A" style={{ width: '40px', height: '40px', objectFit: 'cover', borderRadius: '6px' }} />}
                      </div>

                      <label style={{ fontSize: '0.72rem', fontWeight: 700, color: '#475569' }}>Option B *</label>
                      <input style={inputStyle} value={qForm.option_b} onChange={e => setQForm(p => ({ ...p, option_b: e.target.value }))} placeholder="Option B text" />
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '0.6rem' }}>
                        <label style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: 600 }}> Option B Image:</label>
                        <input type="file" accept={PUBLIC_IMAGE_ACCEPT} onChange={e => uploadImage(e.target.files[0], 'option_b_image')} style={{ fontSize: '0.7rem' }} />
                        {qForm.option_b_image && <img src={qForm.option_b_image} alt="B" style={{ width: '40px', height: '40px', objectFit: 'cover', borderRadius: '6px' }} />}
                      </div>

                      <label style={{ fontSize: '0.72rem', fontWeight: 700, color: '#475569' }}>Option C *</label>
                      <input style={inputStyle} value={qForm.option_c} onChange={e => setQForm(p => ({ ...p, option_c: e.target.value }))} placeholder="Option C text" />
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '0.6rem' }}>
                        <label style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: 600 }}> Option C Image:</label>
                        <input type="file" accept={PUBLIC_IMAGE_ACCEPT} onChange={e => uploadImage(e.target.files[0], 'option_c_image')} style={{ fontSize: '0.7rem' }} />
                        {qForm.option_c_image && <img src={qForm.option_c_image} alt="C" style={{ width: '40px', height: '40px', objectFit: 'cover', borderRadius: '6px' }} />}
                      </div>

                      <label style={{ fontSize: '0.72rem', fontWeight: 700, color: '#475569' }}>Option D *</label>
                      <input style={inputStyle} value={qForm.option_d} onChange={e => setQForm(p => ({ ...p, option_d: e.target.value }))} placeholder="Option D text" />
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '0.6rem' }}>
                        <label style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: 600 }}> Option D Image:</label>
                        <input type="file" accept={PUBLIC_IMAGE_ACCEPT} onChange={e => uploadImage(e.target.files[0], 'option_d_image')} style={{ fontSize: '0.7rem' }} />
                        {qForm.option_d_image && <img src={qForm.option_d_image} alt="D" style={{ width: '40px', height: '40px', objectFit: 'cover', borderRadius: '6px' }} />}
                      </div>
                      {uploading && <p style={{ fontSize: '0.72rem', color: '#1a3c8f', fontWeight: 600 }}> Image upload ho rahi hai...</p>}
                      <select value={qForm.correct_option} onChange={e => setQForm(p => ({ ...p, correct_option: e.target.value }))} style={inputStyle}>
                        <option value="A">A Sahi Hai</option>
                        <option value="B">B Sahi Hai</option>
                        <option value="C">C Sahi Hai</option>
                        <option value="D">D Sahi Hai</option>
                      </select>
                      <textarea style={{ ...inputStyle, height: '60px', resize: 'vertical' }} value={qForm.explanation} onChange={e => setQForm(p => ({ ...p, explanation: e.target.value }))} placeholder="Explanation (optional)" />
                      <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <button onClick={handleSaveQuestion} disabled={saving} style={{ flex: 1, background: '#1a3c8f', color: 'white', border: 'none', padding: '10px', borderRadius: '8px', cursor: 'pointer', fontWeight: 700, fontFamily: 'Poppins, sans-serif' }}>
                          {saving ? 'Saving...' : 'Save Question'}
                        </button>
                        <button onClick={() => setShowQForm(false)} style={{ flex: 1, background: '#f1f5f9', color: '#64748b', border: 'none', padding: '10px', borderRadius: '8px', cursor: 'pointer', fontWeight: 700, fontFamily: 'Poppins, sans-serif' }}>
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}

                  {questions.map((q, i) => (
                    <div key={q.id} style={{ background: '#f8fafc', borderRadius: '10px', padding: '0.75rem', marginBottom: '0.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div style={{ flex: 1 }}>
                        <p style={{ fontSize: '0.82rem', fontWeight: 600, color: '#1e293b', marginBottom: '2px' }}>{i + 1}. {q.question}</p>
                        <p style={{ fontSize: '0.7rem', color: '#16a34a', fontWeight: 700 }}> Sahi: {q.correct_option}</p>
                      </div>
                      <button onClick={() => handleDeleteQuestion(q.id)} style={{ background: '#fee2e2', color: '#991b1b', border: 'none', padding: '4px 8px', borderRadius: '6px', cursor: 'pointer', fontWeight: 700, fontSize: '0.7rem' }}>
                        Delete
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
