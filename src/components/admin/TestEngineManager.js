'use client'

import { useEffect, useMemo, useState } from 'react'
import DepartmentMultiSelect from '@/components/admin/DepartmentMultiSelect'
import { PUBLIC_IMAGE_ACCEPT, validatePublicImageFile } from '@/lib/imageUpload'

const blankTest = { title: '', exam_name: '', exam_slug: '', mode: 'full', duration_minutes: '30', total_questions: '10', total_marks: '100', test_date: '', status: 'upcoming', languages: ['en'], subject_ids: [], topic_ids: [], department_ids: [], instructions: 'Read every question carefully. Select one answer for each question. You may change your answers before submitting. The test will submit automatically when the timer ends.', instructions_locked: true }
const blankQuestion = { subject_id: '', topic_id: '', question: '', option_a: '', option_b: '', option_c: '', option_d: '', correct_option: 'A', explanation: '', question_image: '', option_a_image: '', option_b_image: '', option_c_image: '', option_d_image: '', explanation_image: '', hi: { question: '', option_a: '', option_b: '', option_c: '', option_d: '', explanation: '', question_image: '', option_a_image: '', option_b_image: '', option_c_image: '', option_d_image: '', explanation_image: '' } }
const input = { width: '100%', padding: '10px 12px', border: '1px solid #cbd5e1', borderRadius: 8, fontSize: 14, boxSizing: 'border-box', color: '#172f68', background: '#fff' }
const label = { display: 'block', fontSize: 12, fontWeight: 800, color: '#334155', margin: '12px 0 5px' }
const button = { border: 0, borderRadius: 8, padding: '10px 14px', fontWeight: 800, cursor: 'pointer', background: '#172f68', color: '#fff' }
const secondary = { ...button, background: '#e2e8f0', color: '#172f68' }

function localDate(value) {
  if (!value) return ''
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}

async function postQuestion(payload) {
  const response = await fetch('/api/admin/question-bank', { method: 'POST', credentials: 'same-origin', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
  const data = await response.json().catch(() => ({}))
  if (!response.ok || !data.ok) throw new Error(data.error || 'Question request failed.')
  return data
}

export default function TestEngineManager({ kind }) {
  const isMock = kind === 'mock'
  const [data, setData] = useState({ mockTests: [], liveTests: [], departments: [], subjects: [], topics: [] })
  const [form, setForm] = useState(blankTest)
  const [editingId, setEditingId] = useState(null)
  const [selectedTest, setSelectedTest] = useState(null)
  const [questions, setQuestions] = useState([])
  const [qForm, setQForm] = useState(blankQuestion)
  const [editingQuestionId, setEditingQuestionId] = useState(null)
  const [showForm, setShowForm] = useState(false)
  const [showQuestionForm, setShowQuestionForm] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')

  async function load() {
    setLoading(true)
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), 12000)
    try {
      const response = await fetch('/api/admin/test-engine?kind=' + encodeURIComponent(kind), { cache: 'no-store', credentials: 'same-origin', signal: controller.signal })
      const result = await response.json().catch(() => ({}))
      if (!response.ok || !result.ok) throw new Error(result.error || `Test data could not load (HTTP ${response.status}).`)
      setData(result)
      setMessage('')
      return result
    } catch (error) {
      setMessage(controller.signal.aborted ? 'Test data request timed out. Retry karein.' : error.message || 'Test data could not load.')
      return null
    } finally {
      clearTimeout(timeoutId)
      setLoading(false)
    }
  }
  useEffect(() => { load() }, [])

  const tests = isMock ? data.mockTests : data.liveTests
  const availableTopics = useMemo(() => data.topics.filter(topic => form.subject_ids.includes(topic.subject_id)), [data.topics, form.subject_ids])
  function patch(key, value) { setForm(previous => ({ ...previous, [key]: value })) }
  function toggleArray(key, id) { setForm(previous => ({ ...previous, [key]: previous[key].includes(id) ? previous[key].filter(value => value !== id) : [...previous[key], id] })) }

  function startNew() {
    setEditingId(null)
    setForm({ ...blankTest, subject_ids: data.subjects.map(s => s.id), department_ids: [] })
    setShowForm(true)
    setMessage('')
  }
  function startEdit(test) {
    setEditingId(test.id)
    setForm({
      ...blankTest, ...test, test_date: localDate(test.test_date), duration_minutes: String(test.duration_minutes || 30),
      total_questions: String(test.total_questions || 10), subject_ids: (!isMock || test.mode === 'full') ? data.subjects.map(s => s.id) : (test.subject_ids || []),
      topic_ids: test.topic_ids || [], department_ids: test.department_ids || [], languages: test.languages || ['en'],
      instructions_locked: test.instructions_locked !== false,
    })
    setShowForm(true)
    setMessage('')
  }
  async function saveTest() {
    setSaving(true); setMessage('')
    try {
      const payload = { ...form, id: editingId, kind, duration_minutes: Number(form.duration_minutes), total_questions: Number(form.total_questions) }
      if (isMock && form.mode === 'full') payload.subject_ids = data.subjects.map(s => s.id)
      const response = await fetch('/api/admin/test-engine', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
      const result = await response.json().catch(() => ({}))
      if (!response.ok || !result.ok) throw new Error(result.error || 'Test could not be saved.')
      setShowForm(false); setEditingId(null)
      const refreshed = await load()
      if (!refreshed || !(refreshed[isMock ? 'mockTests' : 'liveTests'] || []).some(test => test.id === result.id)) {
        throw new Error('Test saved, but the refreshed list could not confirm it. Retry the list load.')
      }
      setMessage('Test saved and verified in the list.')
    } catch (error) { setMessage(error.message) } finally { setSaving(false) }
  }


  async function publishTest(test) {
    if (!window.confirm(isMock ? 'Publish this Mock Test to the public test list?' : 'Publish this Live Test schedule? Registration will open until its scheduled start.')) return
    setSaving(true); setMessage('')
    try {
      const response = await fetch('/api/admin/test-engine', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind, action: 'publish', id: test.id }) })
      const result = await response.json().catch(() => ({}))
      if (!response.ok || !result.ok) throw new Error(result.error || 'Live Test could not be published.')
      setMessage(isMock ? 'Mock Test published to the public list.' : 'Live Test published. Registration is now open until the scheduled start.')
      await load()
    } catch (error) { setMessage(error.message) } finally { setSaving(false) }
  }

  async function loadQuestions(test) {
    setSelectedTest(test); setShowQuestionForm(false); setEditingQuestionId(null); setQForm({ ...blankQuestion, subject_id: kind === 'mock' && test.mode !== 'full' ? (test.subject_ids?.[0] || '') : '' })
    try {
      const result = await postQuestion({ kind, action: 'list', parentId: test.id })
      setQuestions(result.questions || [])
    } catch (error) { setMessage(error.message); setQuestions([]) }
  }
  function editQuestion(question) {
    setEditingQuestionId(question.id)
    setQForm({
      subject_id: question.subject_id || '', topic_id: question.topic_id || '',
      question: question.question || '', option_a: question.option_a || '', option_b: question.option_b || '', option_c: question.option_c || '', option_d: question.option_d || '',
      correct_option: question.correct_option || 'A', explanation: question.explanation || '', question_image: question.question_image || '', option_a_image: question.option_a_image || '', option_b_image: question.option_b_image || '', option_c_image: question.option_c_image || '', option_d_image: question.option_d_image || '', explanation_image: question.explanation_image || '',
      hi: { question: question.translations?.hi?.question || '', option_a: question.translations?.hi?.option_a || '', option_b: question.translations?.hi?.option_b || '', option_c: question.translations?.hi?.option_c || '', option_d: question.translations?.hi?.option_d || '', explanation: question.translations?.hi?.explanation || '', question_image: question.translations?.hi?.question_image || '', option_a_image: question.translations?.hi?.option_a_image || '', option_b_image: question.translations?.hi?.option_b_image || '', option_c_image: question.translations?.hi?.option_c_image || '', option_d_image: question.translations?.hi?.option_d_image || '', explanation_image: question.translations?.hi?.explanation_image || '' },
    })
    setShowQuestionForm(true)
  }
  async function uploadQuestionImage(file, field) {
    if (!file) return
    const validationError = validatePublicImageFile(file)
    if (validationError) { setMessage(validationError); return }
    setSaving(true); setMessage('')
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
      setQForm(current => language
        ? ({ ...current, [language]: { ...current[language], [imageField]: result.url } })
        : ({ ...current, [imageField]: result.url }))
    } catch (error) { setMessage(error.message || 'Image upload failed.') }
    finally { setSaving(false) }
  }
  async function removeQuestionImage(field) {
    const [language, imageField] = field.includes('.') ? field.split('.') : [null, field]
    const previous = language ? qForm[language]?.[imageField] : qForm[imageField]
    if (!previous) return
    if (!editingQuestionId) {
      const response = await fetch('/api/admin/question-images', { method: 'DELETE', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url: previous }) })
      const result = await response.json().catch(() => ({}))
      if (!response.ok || !result.ok) { setMessage(result.error || 'Image could not be deleted.'); return }
    }
    setQForm(current => language
      ? ({ ...current, [language]: { ...current[language], [imageField]: '' } })
      : ({ ...current, [imageField]: '' }))
  }

  async function cancelQuestionForm() {
    const original = editingQuestionId ? questions.find(item => item.id === editingQuestionId) : null
    const imageFields = ['question_image','option_a_image','option_b_image','option_c_image','option_d_image','explanation_image']
    const urls = [
      ...imageFields.map(field => qForm[field] && qForm[field] !== original?.[field] ? qForm[field] : null),
      ...imageFields.map(field => qForm.hi?.[field] && qForm.hi[field] !== original?.translations?.hi?.[field] ? qForm.hi[field] : null),
    ].filter(Boolean)
    await Promise.all(urls.map(url => fetch('/api/admin/question-images', { method: 'DELETE', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url }) })))
    setQForm({ ...blankQuestion, subject_id: kind === 'mock' && selectedTest?.mode !== 'full' ? (selectedTest?.subject_ids?.[0] || '') : '' })
    setEditingQuestionId(null)
    setShowQuestionForm(false)
  }

  async function saveQuestion() {
    if (!selectedTest) return
    const required = ['question', 'option_a', 'option_b', 'option_c', 'option_d']
    if (required.some(key => !qForm[key].trim())) { setMessage('English question and all four options are required.'); return }
    const hindiFields = ['question', 'option_a', 'option_b', 'option_c', 'option_d']
    const hasHindi = hindiFields.some(key => qForm.hi[key].trim()) || Object.keys(qForm.hi).some(key => key.endsWith('_image') && qForm.hi[key])
    if ((hasHindi || selectedTest.languages?.includes('hi')) && required.some(key => !qForm.hi[key].trim())) { setMessage('Hindi enabled hai, isliye Hindi question aur chaaron options bharna zaroori hai.'); return }
    setSaving(true); setMessage('')
    try {
      if (hasHindi && !selectedTest.languages?.includes('hi')) {
        const enableResponse = await fetch('/api/admin/test-engine', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind, action: 'enable_language', id: selectedTest.id, language: 'hi' }) })
        const enableResult = await enableResponse.json().catch(() => ({}))
        if (!enableResponse.ok || !enableResult.ok) throw new Error(enableResult.error || 'Hindi could not be enabled for this test.')
        setSelectedTest(current => ({ ...current, languages: enableResult.languages || [...(current.languages || ['en']), 'hi'] }))
      }
      const payload = { ...qForm, translations: (hasHindi || selectedTest.languages?.includes('hi')) ? { hi: qForm.hi } : {} }
      const result = await postQuestion({ kind, action: editingQuestionId ? 'update' : 'create', parentId: selectedTest.id, id: editingQuestionId || undefined, question: payload })
      const refreshed = await postQuestion({ kind, action: 'list', parentId: selectedTest.id })
      setQuestions(refreshed.questions || [])
      setQForm({ ...blankQuestion, subject_id: kind === 'mock' && selectedTest.mode !== 'full' ? (selectedTest.subject_ids?.[0] || '') : '' }); setEditingQuestionId(null); setShowQuestionForm(false)
      setMessage(editingQuestionId ? 'Question updated.' : 'Question added.')
    } catch (error) { setMessage(error.message) } finally { setSaving(false) }
  }
  async function deleteQuestion(id) {
    if (!window.confirm('Delete this question?')) return
    try {
      await postQuestion({ kind, action: 'delete', id })
      const refreshed = await postQuestion({ kind, action: 'list', parentId: selectedTest.id })
      setQuestions(refreshed.questions || [])
      setMessage('Question deleted.')
    } catch (error) { setMessage(error.message) }
  }

  async function openQuestionBuilder(test) {
    await loadQuestions(test)
    setShowQuestionForm(true)
  }

  async function deleteTest(test) {
    if (!window.confirm('Permanently delete this test, its questions and all question images? Tests with existing attempts, payments or result records are protected and cannot be deleted.')) return
    setSaving(true)
    setMessage('')
    try {
      await postQuestion({ kind, action: 'delete_parent', parentId: test.id })
      if (selectedTest?.id === test.id) {
        setSelectedTest(null)
        setQuestions([])
        setShowQuestionForm(false)
      }
      const refreshed = await load()
      if (refreshed && (refreshed[isMock ? 'mockTests' : 'liveTests'] || []).some(item => item.id === test.id)) {
        throw new Error('Delete response returned, but the test is still in the refreshed list.')
      }
      setMessage('Test and associated question files permanently deleted.')
    } catch (error) { setMessage(error.message || 'Test could not be deleted.') }
    finally { setSaving(false) }
  }

  function renderImageControl(field, value, labelText) {
    return <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', marginTop: 6 }}>
      <label style={{ ...label, margin: 0 }}>{labelText} (optional)</label>
      <input type="file" accept={PUBLIC_IMAGE_ACCEPT} onChange={e => { uploadQuestionImage(e.target.files?.[0], field); e.target.value = '' }} />
      {value && <><img src={value} alt={labelText + ' preview'} style={{ display: 'block', maxWidth: 220, maxHeight: 130, width: 'auto', height: 'auto', objectFit: 'contain', borderRadius: 6 }} /><button type="button" style={secondary} onClick={() => removeQuestionImage(field)}>Remove image</button></>}
    </div>
  }

  const heading = isMock ? 'Mock Test Builder' : 'Live Test Manager'
  return <div style={{ maxWidth: 1100, color: '#172f68' }}>
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 18 }}>
      <div><h1 style={{ fontSize: 24, fontWeight: 900 }}>{heading}</h1><p style={{ color: '#64748b', fontSize: 13, marginTop: 4 }}>{isMock ? 'Full Test, Subject Test aur Topic-Wise Test ek hi builder se manage karein.' : 'Subjects, departments, schedule aur Live Test questions manage karein.'}</p></div>
      <button style={{ ...button, padding: '8px 12px', whiteSpace: 'nowrap' }} onClick={startNew}>Add Test</button>
    </div>
    {!data.subjects.length && <p role="status" style={{ background: '#fff7ed', border: '1px solid #fed7aa', color: '#9a3412', borderRadius: 8, padding: 12, marginBottom: 14, fontSize: 13 }}>Subject catalogue is empty. Add subjects from the Admin Subjects page before creating a Mock or Live Test.</p>}
    {message && <p role="status" style={{ padding: 12, marginBottom: 14, borderRadius: 8, background: message.toLowerCase().includes('failed') || message.toLowerCase().includes('required') || message.toLowerCase().includes('could not') ? '#fef2f2' : '#eff6ff', color: message.toLowerCase().includes('failed') || message.toLowerCase().includes('required') || message.toLowerCase().includes('could not') ? '#991b1b' : '#1e40af', fontSize: 13 }}>{message}</p>}
    {showForm && <section style={{ background: '#fff', border: '1px solid #cbd5e1', borderRadius: 14, padding: 18, marginBottom: 18 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 12, flexWrap: 'wrap' }}><h2 style={{ fontSize: 17, fontWeight: 900 }}>{editingId ? 'Edit' : 'Create'} {isMock ? 'Mock Test' : 'Live Test'}</h2><div style={{ display: 'flex', gap: 7, alignItems: 'center' }}><button style={{ ...button, padding: '7px 12px', whiteSpace: 'nowrap' }} disabled={saving} onClick={saveTest}>{saving ? 'Saving…' : 'Save'}</button>{editingId && <button style={{ ...secondary, padding: '7px 12px', whiteSpace: 'nowrap' }} disabled={saving} onClick={() => publishTest(tests.find(test => test.id === editingId))}>{isMock ? 'Publish' : 'Publish Schedule'}</button>}</div></div>
      <label style={label}>Test Title *</label><input style={input} value={form.title} onChange={e => patch('title', e.target.value)} placeholder="e.g. SSC GD Mock Test 01"/>
      <label style={label}>Exam Name</label><input style={input} value={form.exam_name || ''} onChange={e => patch('exam_name', e.target.value)} placeholder="e.g. SSC GD"/>
      {isMock && <><label style={label}>Test Mode *</label><select style={input} value={form.mode} onChange={e => { const mode = e.target.value; setForm(p => ({ ...p, mode, subject_ids: mode === 'full' ? data.subjects.map(subject => subject.id) : [], topic_ids: [] })) }}><option value="full">Full Test (All Subjects)</option><option value="subject">Subject Test (All Topics)</option><option value="topic">Topic-Wise Test (Multiple Topics)</option></select></>}
      <label style={label}>Departments * (multiple allowed)</label><DepartmentMultiSelect value={form.department_ids} onChange={value => patch('department_ids', value)} />
      <label style={label}>Subjects * {isMock && form.mode !== 'full' ? '(select one)' : '(all subjects included)'}</label>
      {isMock && form.mode !== 'full' ? <select style={input} value={form.subject_ids[0] || ''} onChange={e => { patch('subject_ids', e.target.value ? [e.target.value] : []); patch('topic_ids', []) }}><option value="">Select one subject</option>{data.subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select> : <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(180px,1fr))', gap: 8, border: '1px solid #e2e8f0', borderRadius: 8, padding: 10 }}>{data.subjects.map(s => <label key={s.id} style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13 }}><input type="checkbox" checked={form.subject_ids.includes(s.id)} disabled={!isMock || form.mode === 'full'} onChange={() => toggleArray('subject_ids', s.id)} />{s.name}</label>)}</div>}
      {isMock && form.mode === 'topic' && <><label style={label}>Topics * (select multiple)</label><div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(180px,1fr))', gap: 8, border: '1px solid #e2e8f0', borderRadius: 8, padding: 10 }}>{availableTopics.map(t => <label key={t.id} style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13 }}><input type="checkbox" checked={form.topic_ids.includes(t.id)} onChange={() => toggleArray('topic_ids', t.id)} />{t.name}</label>)}{!availableTopics.length && <span style={{ color: '#64748b', fontSize: 12 }}>Is subject ke topics pehle Subjects page mein add karein.</span>}</div></>}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(160px,1fr))', gap: 10 }}>
        <div><label style={label}>Duration (minutes) *</label><input style={input} type="number" min="1" max="600" value={form.duration_minutes} onChange={e => patch('duration_minutes', e.target.value)}/></div>
        <div><label style={label}>Total Questions *</label><input style={input} type="number" min="1" max="500" value={form.total_questions} onChange={e => patch('total_questions', e.target.value)}/></div>
        {!isMock && <div><label style={label}>Start Date & Time *</label><input style={input} type="datetime-local" value={form.test_date} onChange={e => patch('test_date', e.target.value)}/></div>}
      </div>
      <label style={label}>Question Languages (same questions, same IDs)</label><div style={{ display: 'flex', gap: 18, padding: '8px 0' }}>{[['en','English'],['hi','Hindi']].map(([value,name]) => <label key={value} style={{ display: 'flex', gap: 7, alignItems: 'center', fontSize: 13 }}><input type="checkbox" checked={form.languages.includes(value)} onChange={() => patch('languages', form.languages.includes(value) ? form.languages.filter(x => x !== value) : [...form.languages, value])}/>{name}</label>)}</div>
      <label style={label}>Test Instructions</label><textarea style={{ ...input, minHeight: 100, resize: 'vertical' }} value={form.instructions} onChange={e => patch('instructions', e.target.value)} />
      <label style={{ display: 'flex', gap: 8, alignItems: 'center', margin: '12px 0', fontSize: 13, fontWeight: 700 }}><input type="checkbox" checked={form.instructions_locked} onChange={e => patch('instructions_locked', e.target.checked)}/>Lock instructions (default)</label>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 16 }}><button style={secondary} onClick={() => { setShowForm(false); setEditingId(null) }}>Cancel</button></div>
    </section>}
    {loading ? <p style={{ color: '#64748b', padding: 20 }}>Loading tests…</p> : <div style={{ display: 'grid', gap: 10 }}>{tests.map(test => <article key={test.id} style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 12, padding: 14 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, flexWrap: 'wrap' }}><div><h3 style={{ fontWeight: 900 }}>{test.title}</h3><p style={{ color: '#64748b', fontSize: 12, marginTop: 4 }}>{test.exam_name || 'Exam not named'} · {test.duration_minutes} min · {test.total_questions} questions · {(test.languages || ['en']).join(' + ')}</p><p style={{ color: '#64748b', fontSize: 12, marginTop: 3 }}>{isMock ? (test.mode === 'full' ? 'Full Test' : test.mode === 'subject' ? 'Subject Test' : 'Topic-Wise Test') : new Date(test.test_date).toLocaleString() + ' · ' + (test.status || 'upcoming')} · {isMock ? (test.is_published ? 'Published' : 'Draft') : 'Instructions'} {isMock ? '' : (test.instructions_locked ? 'locked' : 'unlocked')}</p></div><div style={{ display: 'flex', flex: '0 0 auto', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 6, marginLeft: 'auto', maxWidth: '100%' }}><button style={{ ...secondary, padding: '7px 10px', whiteSpace: 'nowrap', flexShrink: 0 }} onClick={() => startEdit(test)}>Edit</button><button style={{ ...secondary, padding: '7px 10px', whiteSpace: 'nowrap', flexShrink: 0, color: '#991b1b' }} disabled={saving} onClick={() => deleteTest(test)}>Delete</button><button style={{ ...button, padding: '7px 10px', whiteSpace: 'nowrap', flexShrink: 0 }} disabled={saving} onClick={() => openQuestionBuilder(test)}>Add Question</button></div></div>
    </article>)}{!tests.length && <p style={{ background: '#fff', padding: 20, borderRadius: 10, color: '#64748b' }}>No {isMock ? 'Mock' : 'Live'} Tests created yet.</p>}</div>}
    {selectedTest && <section style={{ background: '#fff', border: '1px solid #cbd5e1', borderRadius: 14, padding: 18, marginTop: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}><div><h2 style={{ fontWeight: 900, fontSize: 17 }}>Questions: {selectedTest.title}</h2><p style={{ color: '#64748b', fontSize: 12 }}>{questions.length} questions saved</p></div><div style={{ display: 'flex', gap: 8 }}><button style={button} onClick={() => { setEditingQuestionId(null); setQForm({ ...blankQuestion, subject_id: kind === 'mock' && selectedTest.mode !== 'full' ? (selectedTest.subject_ids?.[0] || '') : '' }); setShowQuestionForm(true) }}>+ Add Question</button><button style={secondary} onClick={() => setSelectedTest(null)}>Close</button></div></div>
      {showQuestionForm && <div style={{ background: '#f8fafc', borderRadius: 10, padding: 14, marginTop: 14 }}>
        <h3 style={{ fontWeight: 800 }}>{editingQuestionId ? 'Edit Question' : 'New Question'} · English</h3>
        {isMock && <>
          <label style={label}>Question Subject *</label>
          {selectedTest.mode === 'full'
            ? <select style={input} value={qForm.subject_id} onChange={e => setQForm(p => ({ ...p, subject_id: e.target.value, topic_id: '' }))}><option value="">Select subject</option>{data.subjects.map(subject => <option key={subject.id} value={subject.id}>{subject.name}</option>)}</select>
            : <p style={{ ...input, background: '#f8fafc' }}>{data.subjects.find(subject => subject.id === selectedTest.subject_ids?.[0])?.name || 'Selected subject'}</p>}
          <label style={label}>Question Topic {selectedTest.mode === 'topic' ? '*' : '(optional)'}</label>
          <select style={input} value={qForm.topic_id} onChange={e => setQForm(p => ({ ...p, topic_id: e.target.value }))}><option value="">Select topic</option>{data.topics.filter(topic => topic.subject_id === qForm.subject_id && (selectedTest.mode !== 'topic' || selectedTest.topic_ids?.includes(topic.id))).map(topic => <option key={topic.id} value={topic.id}>{topic.name}</option>)}</select>
        </>}
        <label style={label}>Question *</label><textarea style={input} value={qForm.question} onChange={e => setQForm(p => ({ ...p, question: e.target.value }))}/>
        {renderImageControl('question_image', qForm.question_image, 'Question image')}
        {['a','b','c','d'].map(letter => <div key={letter}><label style={label}>Option {letter.toUpperCase()} *</label><input style={input} value={qForm['option_'+letter]} onChange={e => setQForm(p => ({ ...p, ['option_'+letter]: e.target.value }))}/>{renderImageControl('option_'+letter+'_image', qForm['option_'+letter+'_image'], 'Option '+letter.toUpperCase()+' image')}</div>)}
        <label style={label}>Correct Option</label><select style={input} value={qForm.correct_option} onChange={e => setQForm(p => ({ ...p, correct_option: e.target.value }))}>{['A','B','C','D'].map(v => <option key={v}>{v}</option>)}</select>
        <label style={label}>Explanation (optional)</label><textarea style={input} value={qForm.explanation} onChange={e => setQForm(p => ({ ...p, explanation: e.target.value }))}/>
        {renderImageControl('explanation_image', qForm.explanation_image, 'Explanation image')}
        <><h3 style={{ fontWeight: 800, marginTop: 18 }}>Hindi Translation · Same Question ID</h3><p style={{ color: '#64748b', fontSize: 12 }}>Hindi fill karne par test mein Hindi language automatically enable ho jayegi.</p>{['question','option_a','option_b','option_c','option_d','explanation'].map(field => <div key={field}><label style={label}>{field === 'question' ? 'प्रश्न *' : field === 'explanation' ? 'व्याख्या' : 'विकल्प '+field.slice(-1).toUpperCase()+' *'}</label><textarea style={input} value={qForm.hi[field]} onChange={e => setQForm(p => ({ ...p, hi: { ...p.hi, [field]: e.target.value } }))}/>{renderImageControl('hi.'+field+'_image', qForm.hi[field+'_image'], field === 'question' ? 'प्रश्न की image' : field === 'explanation' ? 'व्याख्या की image' : 'विकल्प '+field.slice(-1).toUpperCase()+' की image')}</div>)}</>
        <div style={{ display: 'flex', gap: 8, marginTop: 14 }}><button style={button} disabled={saving} onClick={saveQuestion}>{saving ? 'Saving…' : 'Save Question'}</button><button style={secondary} onClick={cancelQuestionForm}>Cancel</button></div>
      </div>}
      <div style={{ display: 'grid', gap: 8, marginTop: 14 }}>{questions.map((q, index) => <div key={q.id} style={{ border: '1px solid #e2e8f0', borderRadius: 8, padding: 11, display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'center', flexWrap: 'wrap', minWidth: 0 }}><div style={{ flex: '1 1 240px', minWidth: 0 }}><strong style={{ display: 'block', minWidth: 0, overflowWrap: 'anywhere', fontSize: 13 }}>{index + 1}. {q.question}</strong><p style={{ color: '#64748b', fontSize: 11, marginTop: 4 }}>Correct: {q.correct_option} · Hindi {q.translations?.hi?.question ? 'added' : 'not added'}</p></div><div style={{ display: 'flex', flex: '0 0 auto', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 8, marginLeft: 'auto', maxWidth: '100%' }}><button style={{ ...secondary, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 'auto', minWidth: 'max-content', minHeight: 36, padding: '8px 12px', whiteSpace: 'nowrap', flexShrink: 0 }} onClick={() => editQuestion(q)}>Edit</button><button style={{ ...secondary, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 'auto', minWidth: 'max-content', minHeight: 36, padding: '8px 12px', whiteSpace: 'nowrap', flexShrink: 0, color: '#991b1b' }} onClick={() => deleteQuestion(q.id)}>Delete</button></div></div>)}{!questions.length && <p style={{ color: '#64748b', fontSize: 13 }}>No questions yet.</p>}</div>
    </section>}

  </div>
}
