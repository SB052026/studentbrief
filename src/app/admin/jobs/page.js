'use client'

import { useEffect, useMemo, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { inputStyle, labelStyle, btnPrimary, btnSecondary, btnEdit, btnDelete, pageTitle, emptyState } from '@/lib/adminStyles'

const FORMAT_STORAGE_KEY = 'studentbrief:admin-jobs:format:v1'

const SECTION_VISIBILITY_DEFAULTS = {
  important_dates: true, application_fee: true, age_limit: true,
  educational_qualification: true, mode_of_selection: true, how_to_fill_form: true,
  documents: true, vacancy_details: true, physical_measurements: true, medical_criteria: true,
}
const UPDATE_TYPES = ['job', 'result', 'admit_card', 'answer_key']

const blankForm = () => ({
  update_type: 'job', section_visibility: { ...SECTION_VISIBILITY_DEFAULTS },
  category_id: '', exam_slug: '', title: '', description: '',
  apply_link: '', important_dates: [],
  fee_criteria: [], fee_note: '',
  age_as_on: '', age_criteria: [], age_note: '',
  education_qualifications: [],
  mode_of_selection: '', how_to_fill_form: '', documents: '',
})

function parseCsv(source) {
  const rows = []; let row = []; let cell = ''; let quoted = false
  for (let i = 0; i < source.length; i += 1) {
    const ch = source[i]
    if (quoted) {
      if (ch === '"' && source[i + 1] === '"') { cell += '"'; i += 1 }
      else if (ch === '"') quoted = false
      else cell += ch
    } else if (ch === '"' && !cell) quoted = true
    else if (ch === ',') { row.push(cell); cell = '' }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && source[i + 1] === '\n') i += 1
      row.push(cell); rows.push(row); row = []; cell = ''
    } else cell += ch
  }
  if (quoted) throw new Error('CSV closing quote missing.')
  if (cell || row.length) { row.push(cell); rows.push(row) }
  if (!rows.length) return []
  const headers = rows.shift().map((v) => v.replace(/^\uFEFF/, '').trim())
  return rows.filter((r) => r.some((v) => v.trim())).map((r) =>
    Object.fromEntries(headers.map((h, i) => [h, (r[i] || '').trim()])))
}
const parseJson = (value, fallback) => {
  if (!value) return fallback
  const parsed = JSON.parse(value)
  if (!Array.isArray(parsed)) throw new Error('JSON fields must contain arrays.')
  return parsed
}
const parseJsonObject = (value, fallback) => {
  if (!value) return fallback
  const parsed = JSON.parse(value)
  if (!parsed || Array.isArray(parsed) || typeof parsed !== 'object') throw new Error('Visibility JSON must be an object.')
  return parsed
}
const csvHeaders = [
  'category_name','exam_name','update_type','title','description','total_posts','official_apply_url',
  'important_dates_json','fee_criteria_json','fee_note','age_as_on','age_criteria_json',
  'age_note','education_qualifications_json','mode_of_selection','how_to_fill_form','documents','section_visibility_json'
]
const sampleCsv = csvHeaders.join(',') + '\n' +
  '"SSC","CGL Combined Graduate Level","job","Sample Update","Full job description",100,"https://example.gov.in/apply",' +
  '"[{""label"":""First Date"",""date"":""2026-01-10""},{""label"":""Last Date"",""date"":""2026-02-10""}]",' +
  '"[{""categories"":[""General"",""OBC""],""fee"":""200""}]",' +
  '"Fee exemptions as per official notice","2026-01-01",' +
  '"[{""post_name"":""All Posts"",""min_age"":""18 years"",""age_range"":""18-30 years""}]",' +
  '"Age relaxation as per rules",' +
  '"[{""post_name"":""Assistant"",""posts"":""100"",""education"":""Bachelor degree from a recognised university""}]",' +
  '"Written exam and interview","Apply online through the official portal","Photo, signature and ID proof","{}"'

const card = { background: '#fff', border: '1px solid #dfe6ef', borderRadius: 14, padding: '1.1rem', marginBottom: '1rem', boxShadow: '0 2px 8px rgba(15, 23, 42, 0.035)' }
const small = { ...inputStyle, minHeight: 40, padding: '8px 10px', fontSize: '0.82rem' }
const area = { ...inputStyle, minHeight: 110, resize: 'vertical' }

function clearValuesKeepStructure(current) {
  return {
    ...blankForm(),
    important_dates: (current.important_dates?.length ? current.important_dates : blankForm().important_dates).map((r) => ({ label: r.label || '', date: '' })),
    fee_criteria: (current.fee_criteria?.length ? current.fee_criteria : blankForm().fee_criteria).map((r) => ({ categories: [...(r.categories || [])], fee: '' })),
    age_criteria: (current.age_criteria?.length ? current.age_criteria : blankForm().age_criteria).map(() => ({ post_name: '', min_age: '', age_range: '' })),
    education_qualifications: (current.education_qualifications?.length ? current.education_qualifications : blankForm().education_qualifications).map(() => ({ post_name: '', posts: '', education: '' })),
  }
}

export default function AdminJobsPage() {
  const [jobs, setJobs] = useState([])
  const [activeType, setActiveType] = useState('all')
  const [categories, setCategories] = useState([])
  const [exams, setExams] = useState([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [message, setMessage] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [editId, setEditId] = useState(null)
  const [form, setForm] = useState(blankForm)
  const [formatLocked, setFormatLocked] = useState(false)
  const [formatReady, setFormatReady] = useState(false)
  const [dateDraft, setDateDraft] = useState({ label: '', date: '' })
  const [feeDraft, setFeeDraft] = useState({ categories: ['General', 'OBC'], fee: '' })
  const [ageDraft, setAgeDraft] = useState({ post_name: '', min_age: '', age_range: '' })
  const [qualificationDraft, setQualificationDraft] = useState({ post_name: '', posts: '', education: '' })
  const [editingRows, setEditingRows] = useState({ dates: null, fees: null, ages: null, qualifications: null })
  const availableExams = useMemo(() => exams.filter((e) => e.category_id === form.category_id), [exams, form.category_id])
  const visibleJobs = useMemo(() => activeType === 'all' ? jobs : jobs.filter((job) => (job.update_type || 'job') === activeType), [jobs, activeType])
  const switchControl = (label, checked, onChange, stateLabel, ariaLabel) => (
    <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'flex-end', gap: 9, marginLeft: 'auto', minHeight: 30, flexShrink: 0, color: '#475569', fontSize: '.78rem', whiteSpace: 'nowrap' }}>
      <span style={{ fontWeight: 600 }}>{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={ariaLabel || label}
        onClick={() => onChange(!checked)}
        style={{ width: 44, height: 24, boxSizing: 'border-box', borderRadius: 9999, padding: 3, backgroundColor: checked ? '#2563eb' : '#cbd5e1', display: 'inline-flex', alignItems: 'center', justifyContent: 'flex-start', flexShrink: 0, cursor: 'pointer', border: 'none', appearance: 'none', WebkitAppearance: 'none', transition: 'background-color 200ms ease', outlineOffset: 3 }}
      >
        <span style={{ width: 18, height: 18, flex: '0 0 18px', borderRadius: '50%', backgroundColor: '#ffffff', display: 'block', transform: checked ? 'translateX(20px)' : 'translateX(0px)', transition: 'transform 200ms ease', boxShadow: '0 1px 3px rgba(0,0,0,0.2)', pointerEvents: 'none' }} />
      </button>
      <small style={{ minWidth: 42, color: checked ? '#2563eb' : '#64748b', fontSize: '.68rem', fontWeight: 800, letterSpacing: '.035em', textAlign: 'right' }}>{stateLabel || (checked ? 'ON' : 'OFF')}</small>
    </div>
  )
  const visibilityToggle = (label, key) => {
    const enabled = form.section_visibility?.[key] !== false
    return switchControl(label, enabled, (checked) => setForm((p) => ({ ...p, section_visibility: { ...SECTION_VISIBILITY_DEFAULTS, ...p.section_visibility, [key]: checked } })), enabled ? 'ON' : 'OFF', 'Show ' + label + ' on public page')
  }
  const sectionHeader = (title, key) => <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 14, width: '100%', margin: '0 0 14px', minWidth: 0 }}><h3 style={{ margin: 0, color: '#172f68', fontSize: '.98rem', lineHeight: 1.35, fontWeight: 700, letterSpacing: '-.012em', minWidth: 0 }}>{title}</h3>{visibilityToggle('Show on public page', key)}</div>

  async function fetchData() {
    const supabase = createClient()
    const [j, c, e] = await Promise.all([
      supabase.from('jobs').select('*, job_categories(name)').order('created_at', { ascending: false }),
      supabase.from('job_categories').select('id,name,slug').order('name'),
      supabase.from('exam_catalog').select('id,name,slug,category_id').eq('is_active', true).order('name'),
    ])
    if (j.error || c.error || e.error) throw j.error || c.error || e.error
    setJobs(j.data || []); setCategories(c.data || []); setExams(e.data || []); setLoading(false)
  }
  useEffect(() => {
    const requestedType = new URLSearchParams(window.location.search).get('type')
    setActiveType(UPDATE_TYPES.includes(requestedType) ? requestedType : 'all')
    try {
      const saved = JSON.parse(window.localStorage.getItem(FORMAT_STORAGE_KEY) || 'null')
      if (saved?.version === 1 && saved?.structure) {
        const base = blankForm()
        const s = saved.structure
        setForm({
          ...base,
          important_dates: Array.isArray(s.dateHeadings) && s.dateHeadings.length ? s.dateHeadings.map((label) => ({ label: String(label || ''), date: '' })) : base.important_dates,
          fee_criteria: Array.isArray(s.feeGroups) && s.feeGroups.length ? s.feeGroups.map((categories) => ({ categories: Array.isArray(categories) ? categories.filter((v) => ['General','OBC','SC','ST','Women'].includes(v)) : [], fee: '' })) : base.fee_criteria,
          age_criteria: Array.from({ length: Math.max(0, Math.min(100, Number(s.ageRows) || 0)) }, () => ({ post_name: '', min_age: '', age_range: '' })),
          education_qualifications: Array.from({ length: Math.max(0, Math.min(100, Number(s.qualificationRows) || 0)) }, () => ({ post_name: '', posts: '', education: '' })),
        })
        setFormatLocked(saved.locked === true)
      }
    } catch { /* ignore unavailable or malformed local template */ }
    setFormatReady(true)
    fetchData().catch((e) => { setErrorMessage(e.message); setLoading(false) })
  }, [])

  function saveFormatLock(nextLocked) {
    const structure = {
      dateHeadings: form.important_dates.map((r) => r.label || ''),
      feeGroups: form.fee_criteria.map((r) => [...(r.categories || [])]),
      ageRows: form.age_criteria.length,
      qualificationRows: form.education_qualifications.length,
    }
    try { window.localStorage.setItem(FORMAT_STORAGE_KEY, JSON.stringify({ version: 1, locked: nextLocked, structure })) }
    catch { setErrorMessage('Browser could not save the reusable format. Check local storage permissions.'); return }
    setFormatLocked(nextLocked)
    setMessage(nextLocked ? 'Format locked and saved on this device.' : 'Format unlocked. You can edit its structure.')
    setErrorMessage('')
  }

  function resetValues() {
    clearRepeatDrafts()
    setForm((current) => clearValuesKeepStructure(current))
    setEditId(null)
    setMessage('Values cleared. Headings and row structure preserved.')
    setErrorMessage('')
  }

  function resetForm() {
    clearRepeatDrafts()
    setForm((current) => clearValuesKeepStructure(current))
    setEditId(null)
    setShowForm(false)
  }
  function removeRow(key, index) {
    setForm((p) => ({ ...p, [key]: p[key].filter((_, i) => i !== index) }))
    const editKey = { important_dates: 'dates', fee_criteria: 'fees', age_criteria: 'ages', education_qualifications: 'qualifications' }[key]
    if (editKey) setEditingRows((p) => {
      const current = p[editKey]
      if (current === index) return { ...p, [editKey]: null }
      if (current !== null && current > index) return { ...p, [editKey]: current - 1 }
      return p
    })
  }
  function clearRepeatDrafts() {
    setDateDraft({ label: '', date: '' })
    setFeeDraft({ categories: ['General', 'OBC'], fee: '' })
    setAgeDraft({ post_name: '', min_age: '', age_range: '' })
    setQualificationDraft({ post_name: '', posts: '', education: '' })
    setEditingRows({ dates: null, fees: null, ages: null, qualifications: null })
  }

  function saveRepeatRow(key, draft, setDraft, editKey, blankDraft, isValid) {
    if (!isValid(draft)) return
    const index = editingRows[editKey]
    setForm((p) => ({
      ...p,
      [key]: index === null ? [...p[key], draft] : p[key].map((row, i) => i === index ? draft : row),
    }))
    setDraft(blankDraft())
    setEditingRows((p) => ({ ...p, [editKey]: null }))
  }
  function editRepeatRow(key, index, setDraft, editKey) {
    setDraft({ ...form[key][index] })
    setEditingRows((p) => ({ ...p, [editKey]: index }))
  }
  function cancelRepeatEdit(setDraft, blankDraft, editKey) {
    setDraft(blankDraft())
    setEditingRows((p) => ({ ...p, [editKey]: null }))
  }
  const compactList = { display: 'grid', gap: 0, marginTop: 10, borderTop: '1px solid #e2e8f0' }
  const compactItem = { display: 'grid', gridTemplateColumns: 'minmax(0,1fr) auto', alignItems: 'center', gap: 8, padding: '8px 2px', borderBottom: '1px solid #e2e8f0', minWidth: 0 }
  const compactActions = { display: 'flex', gap: 6, flexShrink: 0 }
  const compactButton = { ...btnSecondary, padding: '5px 8px', fontSize: '0.75rem', minHeight: 30 }
  function toPayload(f) {
    if (!f.title.trim() || !f.category_id) throw new Error('Title aur Category required hain.')
    const selectedExam = exams.find((e) => e.slug === f.exam_slug && e.category_id === f.category_id)
    if (f.exam_slug && !selectedExam) throw new Error('Selected Category ke liye valid Exam select karein.')
    const safeUrl = f.apply_link.trim()
    if (safeUrl && !/^https:\/\//i.test(safeUrl)) throw new Error('Official Apply URL https:// se start hona chahiye.')
    const total = f.total_posts === '' ? null : Number(f.total_posts)
    if (total !== null && (!Number.isSafeInteger(total) || total < 0)) throw new Error('Total Posts valid non-negative number hona chahiye.')
    const updateType = UPDATE_TYPES.includes(f.update_type) ? f.update_type : 'job'
    const sectionVisibility = Object.fromEntries(Object.keys(SECTION_VISIBILITY_DEFAULTS).map((key) => [key, f.section_visibility?.[key] !== false]))
    return {
      update_type: updateType, section_visibility: sectionVisibility,
      category_id: f.category_id, exam_slug: f.exam_slug || null, title: f.title.trim(),
      description: f.description || null, total_posts: total, apply_link: safeUrl || null,
      important_dates: f.important_dates.filter((r) => r.label?.trim() && r.date),
      fee_criteria: f.fee_criteria.filter((r) => r.categories?.length && r.fee !== '').map((r) => ({ categories: r.categories, category: r.categories.join('/'), fee: String(r.fee) })),
      fee_note: f.fee_note || null, age_as_on: f.age_as_on || null,
      age_criteria: f.age_criteria.filter((r) => r.post_name?.trim() || r.min_age?.trim() || r.age_range?.trim()),
      age_note: f.age_note || null,
      education_qualifications: f.education_qualifications.filter((r) => r.post_name?.trim() || r.posts !== '' || r.education?.trim()),
      education: f.education_qualifications.map((r) => r.education).filter(Boolean).join('\n\n') || null,
      mode_of_selection: f.mode_of_selection || null, selection_process: f.mode_of_selection || null,
      how_to_fill_form: f.how_to_fill_form || null, documents: f.documents || null,
    }
  }

  async function handleDelete(id) {
    if (!confirm('Delete this latest update?')) return
    const { error } = await createClient().from('jobs').delete().eq('id', id)
    if (error) return setErrorMessage(error.message)
    await fetchData()
    setMessage('Update deleted.')
  }

  async function handleSave() {
    setSaving(true); setErrorMessage(''); setMessage('')
    try {
      const payload = toPayload(form); const supabase = createClient()
      const result = editId
        ? await supabase.from('jobs').update(payload).eq('id', editId)
        : await supabase.from('jobs').insert(payload)
      if (result.error) throw result.error
      await fetchData(); resetForm(); setMessage('Latest update successfully saved.')
    } catch (e) { setErrorMessage(e.message || 'Update save nahi hui.') }
    finally { setSaving(false) }
  }

  function handleEdit(job) {
    clearRepeatDrafts()
    const sourceDates = job.important_dates?.length ? job.important_dates : [
      ...[['Published Date', job.published_date], ['Last Date', job.last_date], ['Exam Date', job.exam_date], ['Physical Date', job.physical_date], ['Medical Date', job.medical_date]]
        .filter(([, date]) => date).map(([label, date]) => ({ label, date })),
    ]
    setForm({
      ...blankForm(), update_type: UPDATE_TYPES.includes(job.update_type) ? job.update_type : 'job',
      section_visibility: { ...SECTION_VISIBILITY_DEFAULTS, ...(job.section_visibility || {}) },
      category_id: job.category_id || '', exam_slug: job.exam_slug || '',
      title: job.title || '', description: job.description || '', total_posts: job.total_posts ?? '',
      apply_link: job.apply_link || '', important_dates: formatLocked
        ? form.important_dates.map((r, i) => ({ ...r, date: sourceDates[i]?.date || '' }))
        : (sourceDates.length ? [...sourceDates, { label: '', date: '' }] : [{ label: 'Last Date', date: '' }]),
      fee_criteria: formatLocked
        ? form.fee_criteria.map((r, i) => ({ ...r, fee: job.fee_criteria?.[i]?.fee ?? '' }))
        : (job.fee_criteria || []).map((r) => ({ ...r, categories: r.categories || String(r.category || '').split('/').filter(Boolean), fee: r.fee ?? '' })).concat(job.fee_criteria?.length ? [] : [{ categories: ['General','OBC'], fee: '' }]),
      fee_note: job.fee_note || '', age_as_on: job.age_as_on || '',
      age_criteria: formatLocked
        ? form.age_criteria.map((r, i) => ({ ...r, ...(job.age_criteria?.[i] || {}), post_name: job.age_criteria?.[i]?.post_name || job.age_criteria?.[i]?.category || '', min_age: job.age_criteria?.[i]?.min_age || '', age_range: job.age_criteria?.[i]?.age_range || [job.age_criteria?.[i]?.min_age, job.age_criteria?.[i]?.max_age].filter(Boolean).join('-') }))
        : (job.age_criteria?.length ? job.age_criteria.map((r) => ({ ...r, post_name: r.post_name || r.category || '', min_age: r.min_age || '', age_range: r.age_range || [r.min_age, r.max_age].filter(Boolean).join('-') })) : [{ post_name: '', min_age: '', age_range: '' }]),
      age_note: job.age_note || '',
      education_qualifications: formatLocked
        ? form.education_qualifications.map((r, i) => ({ ...r, ...(job.education_qualifications?.[i] || {}) }))
        : (job.education_qualifications?.length ? job.education_qualifications : [{ post_name: '', posts: '', education: job.education || '' }]),
      mode_of_selection: job.mode_of_selection || job.selection_process || '',
      how_to_fill_form: job.how_to_fill_form || '', documents: job.documents || '',
    })
    setEditId(job.id); setShowForm(true); setErrorMessage(''); setMessage('')
  }

  async function handleCsvUpload(event) {
    const file = event.target.files?.[0]; event.target.value = ''
    if (!file) return
    if (!file.name.toLowerCase().endsWith('.csv')) return setErrorMessage('Only .csv files are allowed.')
    if (file.size > 2 * 1024 * 1024) return setErrorMessage('CSV must be 2 MB or smaller.')
    setUploading(true); setErrorMessage(''); setMessage('')
    try {
      const rows = parseCsv(await file.text())
      if (!rows.length) throw new Error('CSV contains no data rows.')
      const supabase = createClient()
      const categoryByName = new Map(categories.map((c) => [c.name.trim().toLowerCase(), c]))
      const examByKey = new Map(exams.map((e) => [e.category_id + '|' + e.name.trim().toLowerCase(), e]))
      const payloads = rows.map((r, i) => {
        const category = categoryByName.get((r.category_name || '').toLowerCase())
        if (!category) throw new Error('CSV row ' + (i + 2) + ': Category not found.')
        const exam = r.exam_name ? examByKey.get(category.id + '|' + r.exam_name.toLowerCase()) : null
        if (r.exam_name && !exam) throw new Error('CSV row ' + (i + 2) + ': Exam not found for selected Category.')
        const f = {
          ...blankForm(), update_type: UPDATE_TYPES.includes(r.update_type) ? r.update_type : 'job',
          section_visibility: { ...SECTION_VISIBILITY_DEFAULTS, ...parseJsonObject(r.section_visibility_json, {}) },
          category_id: category.id, exam_slug: exam?.slug || '',
          title: r.title || '', description: r.description || '', total_posts: r.total_posts || '',
          apply_link: r.official_apply_url || '', important_dates: parseJson(r.important_dates_json, []),
          fee_criteria: parseJson(r.fee_criteria_json, []), fee_note: r.fee_note || '',
          age_as_on: r.age_as_on || '', age_criteria: parseJson(r.age_criteria_json, []),
          age_note: r.age_note || '', education_qualifications: parseJson(r.education_qualifications_json, []),
          mode_of_selection: r.mode_of_selection || '', how_to_fill_form: r.how_to_fill_form || '', documents: r.documents || '',
        }
        return toPayload(f)
      })
      const { error } = await supabase.from('jobs').insert(payloads)
      if (error) throw error
      await fetchData()
      setMessage('CSV import complete: ' + payloads.length + ' update(s) added.')
    } catch (e) { setErrorMessage(e.message || 'CSV import failed.') }
    finally { setUploading(false) }
  }

  const field = (label, key, placeholder = '', type = 'text') => (
    <div><label style={labelStyle}>{label}</label><input type={type} value={form[key]} placeholder={placeholder} onChange={(e) => setForm((p) => ({ ...p, [key]: e.target.value }))} style={inputStyle} /></div>
  )
  const textarea = (label, key) => (
    <div><label style={labelStyle}>{label}</label><textarea value={form[key]} onChange={(e) => setForm((p) => ({ ...p, [key]: e.target.value }))} style={area} /></div>
  )

  return <div>
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 16 }}>
      <h1 style={pageTitle}>Latest Updates</h1>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <a href={'data:text/csv;charset=utf-8,' + encodeURIComponent(sampleCsv)} download="latest-updates-template.csv" style={{ ...btnSecondary, textDecoration: 'none' }}>Download CSV Template</a>
        <label style={{ ...btnEdit, cursor: uploading ? 'wait' : 'pointer', opacity: uploading ? .6 : 1 }}>{uploading ? 'Importing…' : 'Upload CSV'}<input type="file" accept=".csv" disabled={uploading} onChange={handleCsvUpload} style={{ display: 'none' }} /></label>
        <button onClick={() => { resetForm(); setShowForm(true) }} style={btnPrimary}>+ New Update</button>
      </div>
    </div>
    {message && <p role="status" style={{ background: '#ecfdf5', color: '#166534', padding: 10, borderRadius: 8 }}>{message}</p>}
    {errorMessage && <p role="alert" style={{ background: '#fff1f2', color: '#9f1239', padding: 10, borderRadius: 8 }}>{errorMessage}</p>}

    <nav aria-label="Filter updates by type" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
      {[['all', 'All'], ['job', 'Job'], ['admit_card', 'Admit Card'], ['result', 'Result'], ['answer_key', 'Answer Key']].map(([type, label]) => (
        <button key={type} type="button" aria-pressed={activeType === type} onClick={() => {
          setActiveType(type)
          const url = new URL(window.location.href)
          if (type === 'all') url.searchParams.delete('type')
          else url.searchParams.set('type', type)
          window.history.replaceState({}, '', url.pathname + url.search)
        }} style={{ border: activeType === type ? '1px solid #1a3c8f' : '1px solid #dbe3ef', borderRadius: 999, padding: '7px 12px', background: activeType === type ? '#eaf1ff' : '#fff', color: activeType === type ? '#1a3c8f' : '#475569', fontWeight: 700, fontSize: 12, cursor: 'pointer' }}>{label}</button>
      ))}
    </nav>

    {showForm && <div style={{ background: '#f8fafc', borderRadius: 14, padding: '1rem', marginBottom: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
        <h2 style={{ color: '#172f68', fontSize: '1.05rem', margin: 0 }}>{editId ? 'Edit Latest Update' : 'New Latest Update'}</h2>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {switchControl(formatLocked ? 'Unlock Format' : 'Lock Format', formatLocked, (checked) => saveFormatLock(checked), formatLocked ? 'LOCKED' : 'UNLOCKED', 'Lock or unlock form format')}
          <button type="button" onClick={resetValues} style={btnSecondary}>Reset</button>
        </div>
      </div>
      <section className="latest-update-card" style={card}>
        <h3 style={{ marginTop: 0, color: '#172f68' }}>Basic Information</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', gap: 12 }}>
          <div><label style={labelStyle}>Update Type *</label><select value={form.update_type} onChange={(e) => setForm((p) => ({ ...p, update_type: e.target.value }))} style={inputStyle}>{UPDATE_TYPES.map((type) => <option key={type} value={type}>{type === 'admit_card' ? 'Admit Card' : type === 'answer_key' ? 'Answer Key' : type[0].toUpperCase() + type.slice(1)}</option>)}</select></div>
          <div><label style={labelStyle}>Category *</label><select value={form.category_id} onChange={(e) => setForm((p) => ({ ...p, category_id: e.target.value, exam_slug: '' }))} style={inputStyle}><option value="">Select Category</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
          <div><label style={labelStyle}>Exam</label><select value={form.exam_slug} disabled={!form.category_id} onChange={(e) => setForm((p) => ({ ...p, exam_slug: e.target.value }))} style={inputStyle}><option value="">Select Exam</option>{availableExams.map((e) => <option key={e.id} value={e.slug}>{e.name}</option>)}</select></div>
          {field('Update Title *','title','Enter update title')}
        </div>
        <div style={{ marginTop: 12 }}>{textarea('Description','description')}</div>
        <div style={{ ...card, margin: '12px 0 0', padding: 12, maxWidth: 260 }}><label style={labelStyle}>Total Posts</label><input type="number" min="0" value={form.total_posts} onChange={(e) => setForm((p) => ({ ...p, total_posts: e.target.value }))} style={small} placeholder="e.g. 250" /></div>
        <div style={{ marginTop: 12 }}>{field(form.update_type === 'job' ? 'Official Apply URL' : 'Official View & Download URL','apply_link','https://official-portal.gov.in','url')}</div>
      </section>

      <section className="latest-update-card" style={card}>
        {sectionHeader('Important Dates', 'important_dates')}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr)) auto', gap: 8, alignItems: 'end' }}>
          <div><label style={labelStyle}>Date Heading</label><input style={small} value={dateDraft.label} disabled={formatLocked} onChange={(e) => setDateDraft((p) => ({ ...p, label: e.target.value }))} placeholder="e.g. Last Date" /></div>
          <div><label style={labelStyle}>Date</label><input type="date" style={small} value={dateDraft.date} onChange={(e) => setDateDraft((p) => ({ ...p, date: e.target.value }))} /></div>
          <button type="button" disabled={formatLocked && editingRows.dates === null} onClick={() => saveRepeatRow('important_dates', dateDraft, setDateDraft, 'dates', () => ({ label: '', date: '' }), (r) => Boolean(r.label.trim() && r.date))} style={{ ...btnSecondary, opacity: formatLocked && editingRows.dates === null ? .5 : 1 }}>{editingRows.dates === null ? '+ Add Date' : 'Update Date'}</button>
          {editingRows.dates !== null && <button type="button" onClick={() => cancelRepeatEdit(setDateDraft, () => ({ label: '', date: '' }), 'dates')} style={compactButton}>Cancel</button>}
        </div>
        <div style={compactList}>{form.important_dates.map((r,i) => <div key={i} style={compactItem}>
          <span style={{ minWidth: 0, overflowWrap: 'anywhere', fontSize: '0.84rem' }}><strong>{r.label || 'Untitled date'}</strong> <span style={{ color: '#64748b' }}>· {r.date || 'Date not set'}</span></span>
          <span style={compactActions}><button type="button" onClick={() => editRepeatRow('important_dates',i,setDateDraft,'dates')} style={compactButton}>Edit</button><button type="button" onClick={() => removeRow('important_dates',i)} disabled={formatLocked} style={{ ...btnDelete, padding: '5px 8px', fontSize: '0.75rem', minHeight: 30, opacity: formatLocked ? .45 : 1 }}>×</button></span>
        </div>)}</div>
      </section>

      <section className="latest-update-card" style={card}>
        {sectionHeader('Application Fee', 'application_fee')}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr)) auto', gap: 8, alignItems: 'end' }}>
          <div><label style={labelStyle}>Categories (select multiple)</label><select multiple value={feeDraft.categories} onChange={(e) => setFeeDraft((p) => ({ ...p, categories: Array.from(e.target.selectedOptions, o => o.value) }))} style={{ ...small, height: 76, minHeight: 76 }}>{['General','OBC','SC','ST','Women'].map(v => <option key={v} value={v}>{v}</option>)}</select></div>
          <div><label style={labelStyle}>Fee Amount (₹)</label><input type="number" min="0" style={small} value={feeDraft.fee} onChange={(e) => setFeeDraft((p) => ({ ...p, fee: e.target.value }))} placeholder="200" /></div>
          <button type="button" disabled={formatLocked && editingRows.fees === null} onClick={() => saveRepeatRow('fee_criteria', feeDraft, setFeeDraft, 'fees', () => ({ categories: [], fee: '' }), (r) => Boolean(r.categories.length && r.fee !== '' && Number(r.fee) >= 0))} style={{ ...btnSecondary, opacity: formatLocked && editingRows.fees === null ? .5 : 1 }}>{editingRows.fees === null ? '+ Add Fee' : 'Update Fee'}</button>
          {editingRows.fees !== null && <button type="button" onClick={() => cancelRepeatEdit(setFeeDraft, () => ({ categories: [], fee: '' }), 'fees')} style={compactButton}>Cancel</button>}
        </div>
        <div style={compactList}>{form.fee_criteria.map((r,i) => <div key={i} style={compactItem}>
          <span style={{ minWidth: 0, overflowWrap: 'anywhere', fontSize: '0.84rem' }}><strong>{(r.categories || []).join(', ') || r.category || 'No category'}</strong> <span style={{ color: '#64748b' }}>· ₹{r.fee || '0'}</span></span>
          <span style={compactActions}><button type="button" onClick={() => editRepeatRow('fee_criteria',i,setFeeDraft,'fees')} style={compactButton}>Edit</button><button type="button" onClick={() => removeRow('fee_criteria',i)} disabled={formatLocked} style={{ ...btnDelete, padding: '5px 8px', fontSize: '0.75rem', minHeight: 30, opacity: formatLocked ? .45 : 1 }}>×</button></span>
        </div>)}</div>
        <div style={{ marginTop: 12 }}>{textarea('Additional Fee Information','fee_note')}</div>
      </section>

      <section className="latest-update-card" style={card}>
        {sectionHeader('Age Limit', 'age_limit')}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(130px,1fr))', gap: 8, maxWidth: 280 }}>{field('Age Limit As On','age_as_on','','date')}</div>
        <div style={{ marginTop: 12, fontWeight: 600, fontSize: '0.9rem' }}>Post-wise Age Requirements</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(125px,1fr)) auto', gap: 8, alignItems: 'end', marginTop: 8 }}>
          <div><label style={labelStyle}>Post Name</label><input style={small} value={ageDraft.post_name} onChange={(e) => setAgeDraft((p) => ({ ...p, post_name: e.target.value }))} placeholder="All Posts" /></div>
          <div><label style={labelStyle}>Minimum Age</label><input style={small} value={ageDraft.min_age} onChange={(e) => setAgeDraft((p) => ({ ...p, min_age: e.target.value }))} placeholder="18 years" /></div>
          <div><label style={labelStyle}>Age Range</label><input style={small} value={ageDraft.age_range} onChange={(e) => setAgeDraft((p) => ({ ...p, age_range: e.target.value }))} placeholder="18-30 years" /></div>
          <button type="button" disabled={formatLocked && editingRows.ages === null} onClick={() => saveRepeatRow('age_criteria', ageDraft, setAgeDraft, 'ages', () => ({ post_name: '', min_age: '', age_range: '' }), (r) => Boolean(r.post_name.trim() || r.min_age.trim() || r.age_range.trim()))} style={{ ...btnSecondary, opacity: formatLocked && editingRows.ages === null ? .5 : 1 }}>{editingRows.ages === null ? '+ Add Age' : 'Update Age'}</button>
          {editingRows.ages !== null && <button type="button" onClick={() => cancelRepeatEdit(setAgeDraft, () => ({ post_name: '', min_age: '', age_range: '' }), 'ages')} style={compactButton}>Cancel</button>}
        </div>
        <div style={compactList}>{form.age_criteria.map((r,i) => <div key={i} style={compactItem}>
          <span style={{ minWidth: 0, overflowWrap: 'anywhere', fontSize: '0.84rem' }}><strong>{r.post_name || 'All Posts'}</strong> <span style={{ color: '#64748b' }}>· {r.min_age || 'Min age not set'} · {r.age_range || 'Range not set'}</span></span>
          <span style={compactActions}><button type="button" onClick={() => editRepeatRow('age_criteria',i,setAgeDraft,'ages')} style={compactButton}>Edit</button><button type="button" onClick={() => removeRow('age_criteria',i)} disabled={formatLocked} style={{ ...btnDelete, padding: '5px 8px', fontSize: '0.75rem', minHeight: 30, opacity: formatLocked ? .45 : 1 }}>×</button></span>
        </div>)}</div>
        <div style={{ marginTop: 12 }}>{textarea('Additional Age Information','age_note')}</div>
      </section>

      <section className="latest-update-card" style={card}>
        {sectionHeader('Educational Qualification', 'educational_qualification')}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(130px,1fr))', gap: 8, alignItems: 'end' }}>
          <div><label style={labelStyle}>Post Name</label><input style={small} value={qualificationDraft.post_name} onChange={(e) => setQualificationDraft((p) => ({ ...p, post_name: e.target.value }))} placeholder="Post name" /></div>
          <div><label style={labelStyle}>Number of Posts</label><input type="number" min="0" style={small} value={qualificationDraft.posts} onChange={(e) => setQualificationDraft((p) => ({ ...p, posts: e.target.value }))} placeholder="e.g. 100" /></div>
          <div><label style={labelStyle}>Education / Eligibility</label><input style={small} value={qualificationDraft.education} onChange={(e) => setQualificationDraft((p) => ({ ...p, education: e.target.value }))} placeholder="Qualification" /></div>
          <button type="button" disabled={formatLocked && editingRows.qualifications === null} onClick={() => saveRepeatRow('education_qualifications', qualificationDraft, setQualificationDraft, 'qualifications', () => ({ post_name: '', posts: '', education: '' }), (r) => Boolean(r.post_name.trim() || r.posts !== '' || r.education.trim()))} style={{ ...btnSecondary, opacity: formatLocked && editingRows.qualifications === null ? .5 : 1 }}>{editingRows.qualifications === null ? '+ Add Qualification' : 'Update Qualification'}</button>
          {editingRows.qualifications !== null && <button type="button" onClick={() => cancelRepeatEdit(setQualificationDraft, () => ({ post_name: '', posts: '', education: '' }), 'qualifications')} style={compactButton}>Cancel</button>}
        </div>
        <div style={compactList}>{form.education_qualifications.map((r,i) => <div key={i} style={compactItem}>
          <span style={{ minWidth: 0, overflowWrap: 'anywhere', fontSize: '0.84rem' }}><strong>{r.post_name || 'Qualification'}</strong> <span style={{ color: '#64748b' }}>· {r.posts || 'Posts not set'} · {r.education || 'Eligibility not set'}</span></span>
          <span style={compactActions}><button type="button" onClick={() => editRepeatRow('education_qualifications',i,setQualificationDraft,'qualifications')} style={compactButton}>Edit</button><button type="button" onClick={() => removeRow('education_qualifications',i)} disabled={formatLocked} style={{ ...btnDelete, padding: '5px 8px', fontSize: '0.75rem', minHeight: 30, opacity: formatLocked ? .45 : 1 }}>×</button></span>
        </div>)}</div>
      </section>

      <section className="latest-update-card" style={card}>
        {sectionHeader('Mode of Selection', 'mode_of_selection')}
        {textarea('Mode of Selection','mode_of_selection')}
      </section>
      <section className="latest-update-card" style={card}>
        {sectionHeader('How to Fill Form', 'how_to_fill_form')}
        {textarea('How to Fill Form','how_to_fill_form')}
      </section>
      <section className="latest-update-card" style={card}>
        {sectionHeader('Required Documents', 'documents')}
        {textarea('Required Documents','documents')}
      </section>
      <section className="latest-update-card" style={card}>
        {sectionHeader('Vacancy Details', 'vacancy_details')}
        <p className="section-help">Controls whether saved vacancy details appear on the public update page.</p>
      </section>
      <section className="latest-update-card" style={card}>
        {sectionHeader('Physical Requirements', 'physical_measurements')}
        <p className="section-help">Controls whether saved physical requirements appear on the public update page.</p>
      </section>
      <section className="latest-update-card" style={card}>
        {sectionHeader('Medical Criteria', 'medical_criteria')}
        <p className="section-help">Controls whether saved medical criteria appear on the public update page.</p>
      </section>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <button onClick={handleSave} disabled={saving} style={{ ...btnPrimary, flex: 1 }}>{saving ? 'Saving…' : editId ? 'Update Latest Update' : 'Save Latest Update'}</button>
        <button onClick={resetForm} style={btnSecondary}>Cancel</button>
      </div>
    </div>}

    {loading ? <div style={emptyState}>Loading...</div> : visibleJobs.length ? <div style={{ display: 'grid', gap: 10 }}>{visibleJobs.map((job) => <div key={job.id} className="job-update-card" style={{ background: '#fff', padding: 14, borderRadius: 12, display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center' }}>
      <div><strong>{job.title}</strong><div style={{ fontSize: 12, color: '#64748b' }}>{job.update_type === 'admit_card' ? 'Admit Card' : job.update_type === 'answer_key' ? 'Answer Key' : (job.update_type || 'job').replace(/^./, (v) => v.toUpperCase())} · {job.job_categories?.name} {job.exam_slug ? ' · ' + job.exam_slug : ''}</div></div>
      <div className="job-update-card-actions" style={{ display: 'flex', gap: 8 }}><button onClick={() => handleEdit(job)} style={btnEdit}>Edit</button><button onClick={() => handleDelete(job.id)} style={btnDelete}>Delete</button></div>
    </div>)}</div> : <div style={emptyState}>{jobs.length ? 'No updates in this category yet.' : 'No updates yet'}</div>}
    <style jsx>{`
      .latest-update-card { transition: border-color .18s ease, box-shadow .18s ease; }
      .latest-update-card:hover { border-color: #cbd5e1 !important; box-shadow: 0 5px 16px rgba(15, 23, 42, .055) !important; }
      .section-help { margin: 0; color: #64748b; font-size: .78rem; line-height: 1.5; }
      @media (max-width: 640px) {
        .latest-update-card { padding: .9rem !important; border-radius: 12px !important; }
        .job-update-card {
          flex-direction: column;
          align-items: stretch;
          min-width: 0;
        }
        .job-update-card > div:first-child {
          min-width: 0;
          overflow-wrap: anywhere;
        }
        .job-update-card-actions {
          display: grid !important;
          grid-template-columns: minmax(0, 1fr);
          gap: 8px;
          width: 100%;
        }
        .job-update-card-actions button {
          width: 100%;
          min-width: 0;
          box-sizing: border-box;
        }
      }
    `}</style>
  </div>
}