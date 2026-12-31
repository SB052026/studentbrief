'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

const inputStyle = {
  width: '100%', minHeight: '44px', padding: '10px 12px',
  border: '1px solid #cbd5e1', borderRadius: '9px',
  background: '#fff', color: '#0f172a', fontSize: '0.9rem', outlineColor: '#1a3c8f',
}
const labelStyle = { display: 'block', margin: '0 0 7px', color: '#334155', fontSize: '0.8rem', fontWeight: 700 }
const primaryButton = { minHeight: '42px', border: 0, borderRadius: '9px', padding: '9px 16px', background: '#1a3c8f', color: '#fff', fontWeight: 700, fontSize: '0.82rem', cursor: 'pointer' }
const secondaryButton = { ...primaryButton, background: '#f97316' }
const editButton = { ...primaryButton, minHeight: '32px', padding: '5px 10px', background: '#e2e8f0', color: '#334155' }
const cardStyle = { background: '#fff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '1.1rem', boxShadow: '0 2px 8px rgba(15,23,42,0.04)' }

const slugify = (value) => String(value || '')
  .normalize('NFKD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-|-$/g, '')

async function uniqueSlug(supabase, table, value, excludeId = null) {
  const rawBase = slugify(value) || (table === 'job_categories' ? 'category' : 'exam')
  const base = table === 'exam_catalog' ? rawBase.replace(/-/g, '_') : rawBase
  let candidate = base
  let suffix = 2
  while (true) {
    let query = supabase.from(table).select('id').eq('slug', candidate)
    if (excludeId) query = query.neq('id', excludeId)
    const { data, error } = await query.limit(1)
    if (error) throw error
    if (!data?.length) return candidate
    candidate = `${base}${table === 'exam_catalog' ? '_' : '-'}${suffix++}`
  }
}

// RFC-4180-style CSV reader. Only the first column is used as Category Name.
function parseCategoryCsv(source) {
  const rows = []
  let row = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < source.length; i += 1) {
    const char = source[i]
    if (quoted) {
      if (char === '"' && source[i + 1] === '"') { cell += '"'; i += 1 }
      else if (char === '"') quoted = false
      else cell += char
    } else if (char === '"' && cell.length === 0) quoted = true
    else if (char === ',') { row.push(cell); cell = '' }
    else if (char === '\n' || char === '\r') {
      if (char === '\r' && source[i + 1] === '\n') i += 1
      row.push(cell); rows.push(row); row = []; cell = ''
    } else cell += char
  }
  if (quoted) throw new Error('CSV में closing quote missing है।')
  if (cell.length || row.length) { row.push(cell); rows.push(row) }
  return rows.map((item) => String(item[0] || '').replace(/^\uFEFF/, '').trim())
}

export default function AdminCategoriesPage() {
  const [categories, setCategories] = useState([])
  const [exams, setExams] = useState([])
  const [loading, setLoading] = useState(true)
  const [categoryFormOpen, setCategoryFormOpen] = useState(false)
  const [examFormOpen, setExamFormOpen] = useState(false)
  const [categoryName, setCategoryName] = useState('')
  const [examName, setExamName] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('')
  const [editingCategoryId, setEditingCategoryId] = useState(null)
  const [editingExamId, setEditingExamId] = useState(null)
  const [savingCategory, setSavingCategory] = useState(false)
  const [savingExam, setSavingExam] = useState(false)
  const [uploadingCsv, setUploadingCsv] = useState(false)
  const [message, setMessage] = useState('')
  const [errorMessage, setErrorMessage] = useState('')

  async function loadData() {
    setLoading(true)
    setErrorMessage('')
    try {
      const supabase = createClient()
      const [categoryResult, examResult] = await Promise.all([
        supabase.from('job_categories').select('id, name, slug').order('name'),
        supabase.from('exam_catalog').select('id, name, slug, category_id').eq('is_active', true).order('name'),
      ])
      if (categoryResult.error || examResult.error) throw categoryResult.error || examResult.error
      const nextCategories = categoryResult.data || []
      const categoryNames = new Map(nextCategories.map((item) => [item.id, item.name]))
      setCategories(nextCategories)
      setExams((examResult.data || []).map((item) => ({
        ...item, categoryName: categoryNames.get(item.category_id) || 'Category unavailable',
      })))
      setSelectedCategory((current) => current || nextCategories[0]?.id || '')
    } catch (error) {
      setErrorMessage(error?.message || 'Categories load nahi ho paaye. Retry karein.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { loadData() }, [])

  async function rollbackCategory(supabase, created) {
    if (!created.jobId) return
    await supabase.from('result_category_exam_category_map').delete().eq('job_category_id', created.jobId)
    await supabase.from('admitcard_category_exam_category_map').delete().eq('job_category_id', created.jobId)
    await supabase.from('answerkey_category_exam_category_map').delete().eq('job_category_id', created.jobId)
    if (created.resultId) await supabase.from('result_categories').delete().eq('id', created.resultId)
    if (created.admitcardId) await supabase.from('admitcard_categories').delete().eq('id', created.admitcardId)
    if (created.answerkeyId) await supabase.from('answerkey_categories').delete().eq('id', created.answerkeyId)
    if (created.mockId) await supabase.from('mock_categories').delete().eq('id', created.mockId)
    await supabase.from('job_categories').delete().eq('id', created.jobId)
  }

  async function createCategoriesBatch(supabase, names) {
    const { data: existing, error: existingError } = await supabase
      .from('job_categories').select('name, slug')
    if (existingError) throw existingError

    const knownNames = new Set((existing || []).map((item) => item.name.trim().toLocaleLowerCase()))
    const usedSlugs = new Set((existing || []).map((item) => item.slug).filter(Boolean))
    const uniqueNames = []
    for (const rawName of names) {
      const name = String(rawName || '').trim()
      const normalized = name.toLocaleLowerCase()
      if (name.length < 2 || name.length > 100 || knownNames.has(normalized)) continue
      knownNames.add(normalized)
      uniqueNames.push(name)
    }
    if (!uniqueNames.length) return { added: 0, skipped: names.length }

    const rows = uniqueNames.map((name) => {
      const base = slugify(name) || 'category'
      let slug = base
      let suffix = 2
      while (usedSlugs.has(slug)) slug = `${base}-${suffix++}`
      usedSlugs.add(slug)
      return { name, slug }
    })
    const created = { jobIds: [], resultIds: [], admitcardIds: [], answerkeyIds: [], mockIds: [] }
    try {
      const { data: jobs, error: jobsError } = await supabase.from('job_categories')
        .insert(rows).select('id, slug')
      if (jobsError) throw jobsError
      created.jobIds = (jobs || []).map((item) => item.id)
      const jobIdsBySlug = new Map((jobs || []).map((item) => [item.slug, item.id]))

      const [resultInsert, admitInsert, answerInsert] = await Promise.all([
        supabase.from('result_categories').insert(rows).select('id, slug'),
        supabase.from('admitcard_categories').insert(rows).select('id, slug'),
        supabase.from('answerkey_categories').insert(rows).select('id, slug'),
      ])
      created.resultIds = (resultInsert.data || []).map((item) => item.id)
      created.admitcardIds = (admitInsert.data || []).map((item) => item.id)
      created.answerkeyIds = (answerInsert.data || []).map((item) => item.id)
      if (resultInsert.error) throw resultInsert.error
      if (admitInsert.error) throw admitInsert.error
      if (answerInsert.error) throw answerInsert.error

      const resultLinks = (resultInsert.data || []).map((item) => ({
        result_category_id: item.id, job_category_id: jobIdsBySlug.get(item.slug),
      }))
      const admitLinks = (admitInsert.data || []).map((item) => ({
        admitcard_category_id: item.id, job_category_id: jobIdsBySlug.get(item.slug),
      }))
      const answerLinks = (answerInsert.data || []).map((item) => ({
        answerkey_category_id: item.id, job_category_id: jobIdsBySlug.get(item.slug),
      }))
      const [resultMap, admitMap, answerMap, mockInsert] = await Promise.all([
        supabase.from('result_category_exam_category_map').insert(resultLinks),
        supabase.from('admitcard_category_exam_category_map').insert(admitLinks),
        supabase.from('answerkey_category_exam_category_map').insert(answerLinks),
        supabase.from('mock_categories').insert(uniqueNames.map((name) => ({ name }))).select('id'),
      ])
      created.mockIds = (mockInsert.data || []).map((item) => item.id)
      if (resultMap.error) throw resultMap.error
      if (admitMap.error) throw admitMap.error
      if (answerMap.error) throw answerMap.error
      if (mockInsert.error) throw mockInsert.error
      return { added: uniqueNames.length, skipped: names.length - uniqueNames.length }
    } catch (error) {
      if (created.jobIds.length) {
        await Promise.all([
          supabase.from('result_category_exam_category_map').delete().in('job_category_id', created.jobIds),
          supabase.from('admitcard_category_exam_category_map').delete().in('job_category_id', created.jobIds),
          supabase.from('answerkey_category_exam_category_map').delete().in('job_category_id', created.jobIds),
        ])
      }
      const cleanup = [
        created.resultIds.length && supabase.from('result_categories').delete().in('id', created.resultIds),
        created.admitcardIds.length && supabase.from('admitcard_categories').delete().in('id', created.admitcardIds),
        created.answerkeyIds.length && supabase.from('answerkey_categories').delete().in('id', created.answerkeyIds),
        created.mockIds.length && supabase.from('mock_categories').delete().in('id', created.mockIds),
        created.jobIds.length && supabase.from('job_categories').delete().in('id', created.jobIds),
      ].filter(Boolean)
      await Promise.all(cleanup)
      throw error
    }
  }

  async function createCategoryRecord(supabase, name) {
    const result = await createCategoriesBatch(supabase, [name])
    if (result.added !== 1) throw Object.assign(new Error('duplicate'), { code: '23505' })
  }

  async function saveCategory(keepOpen) {
    const name = categoryName.trim()
    if (name.length < 2 || name.length > 100) {
      setErrorMessage('Category Name 2 se 100 characters ke beech hona chahiye.')
      return
    }
    setSavingCategory(true); setErrorMessage(''); setMessage('')
    const supabase = createClient()
    try {
      const duplicate = categories.some((item) =>
        item.name.trim().toLocaleLowerCase() === name.toLocaleLowerCase() && item.id !== editingCategoryId)
      if (duplicate) throw Object.assign(new Error('duplicate'), { code: '23505' })

      if (editingCategoryId) {
        const current = categories.find((item) => item.id === editingCategoryId)
        if (!current) throw new Error('Category unavailable')
        const slug = await uniqueSlug(supabase, 'job_categories', name, editingCategoryId)
        const { error } = await supabase.from('job_categories').update({ name, slug }).eq('id', editingCategoryId)
        if (error) throw error

        const mirrorSpecs = [
          { map: 'result_category_exam_category_map', idColumn: 'result_category_id', table: 'result_categories' },
          { map: 'admitcard_category_exam_category_map', idColumn: 'admitcard_category_id', table: 'admitcard_categories' },
          { map: 'answerkey_category_exam_category_map', idColumn: 'answerkey_category_id', table: 'answerkey_categories' },
        ]
        for (const spec of mirrorSpecs) {
          const { data: links, error: linkError } = await supabase.from(spec.map)
            .select(spec.idColumn).eq('job_category_id', editingCategoryId)
          if (linkError) throw linkError
          for (const link of links || []) {
            const { error: updateError } = await supabase.from(spec.table)
              .update({ name, slug }).eq('id', link[spec.idColumn])
            if (updateError) throw updateError
          }
        }
        const { error: mockUpdateError } = await supabase.from('mock_categories')
          .update({ name }).eq('name', current.name)
        if (mockUpdateError) throw mockUpdateError
        setEditingCategoryId(null)
      } else {
        await createCategoryRecord(supabase, name)
      }
      await loadData()
      setCategoryName('')
      setCategoryFormOpen(keepOpen)
      setMessage(`Category "${name}" saved.`)
    } catch (error) {
      setErrorMessage(error?.code === '23505'
        ? 'Yeh Category Name pehle se maujood hai.'
        : 'Category save nahi hui. Admin permissions aur database constraints check karein.')
    } finally { setSavingCategory(false) }
  }

  function startCategoryEdit(item) {
    setEditingCategoryId(item.id)
    setCategoryName(item.name)
    setCategoryFormOpen(true)
    setErrorMessage(''); setMessage('')
  }

  async function saveExam(keepOpen) {
    const name = examName.trim()
    if (!selectedCategory) { setErrorMessage('Pehle Category select karein.'); return }
    if (name.length < 2 || name.length > 160) {
      setErrorMessage('Exam Name 2 se 160 characters ke beech hona chahiye.')
      return
    }

    setSavingExam(true); setErrorMessage(''); setMessage('')
    const supabase = createClient()
    try {
      const { data: existingExams, error: listError } = await supabase.from('exam_catalog')
        .select('id, name').eq('category_id', selectedCategory).eq('is_active', true)
      if (listError) throw listError
      const duplicate = (existingExams || []).some((item) =>
        item.id !== editingExamId && item.name.trim().toLocaleLowerCase() === name.toLocaleLowerCase())
      if (duplicate) {
        setErrorMessage('Is Category mein yeh Exam Name pehle se maujood hai.')
        return
      }

      const slug = await uniqueSlug(supabase, 'exam_catalog', name, editingExamId)
      const payload = { category_id: selectedCategory, name, slug, is_active: true }
      const result = editingExamId
        ? await supabase.from('exam_catalog').update(payload).eq('id', editingExamId)
        : await supabase.from('exam_catalog').insert(payload)
      if (result.error) throw result.error
      setEditingExamId(null)
      await loadData()
      setExamName('')
      setExamFormOpen(keepOpen)
      if (!keepOpen) setSelectedCategory('')
      setMessage(`Exam Name "${name}" saved.`)
    } catch {
      setErrorMessage('Exam Name save nahi hua. Admin permissions aur database constraints check karein.')
    } finally { setSavingExam(false) }
  }

  function startExamEdit(item) {
    setEditingExamId(item.id)
    setExamName(item.name)
    setSelectedCategory(item.category_id)
    setExamFormOpen(true)
    setErrorMessage(''); setMessage('')
  }

  async function handleCsvUpload(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!file.name.toLowerCase().endsWith('.csv')) {
      setErrorMessage('Sirf .csv file upload karein.')
      return
    }
    if (file.size > 2 * 1024 * 1024) {
      setErrorMessage('CSV file 2 MB se chhoti honi chahiye.')
      return
    }

    setUploadingCsv(true); setErrorMessage(''); setMessage('')
    try {
      const rows = parseCategoryCsv(await file.text())
      const names = rows.filter((name, index) =>
        name && !(index === 0 && /^(category|category name|name)$/i.test(name))
        && name.length >= 2 && name.length <= 100)
      const supabase = createClient()
      const result = await createCategoriesBatch(supabase, names)
      await loadData()
      setMessage(`CSV complete: ${result.added} added, ${result.skipped + rows.length - names.length} skipped.`)
    } catch (error) {
      setErrorMessage(error?.message || 'CSV file parse nahi ho paayi.')
    } finally { setUploadingCsv(false) }
  }

  return (
    <div style={{ maxWidth: '980px', margin: '0 auto' }}>
      <h1 style={{ margin: '0 0 1.1rem', color: '#172f68', fontSize: '1.35rem', fontWeight: 900 }}>Categories</h1>
      {errorMessage && <p role="alert" style={{ margin: '0 0 1rem', padding: '10px 12px', borderRadius: '9px', background: '#fff1f2', color: '#9f1239', fontSize: '0.82rem' }}>{errorMessage}</p>}
      {message && <p role="status" style={{ margin: '0 0 1rem', padding: '10px 12px', borderRadius: '9px', background: '#f0fdf4', color: '#166534', fontSize: '0.82rem' }}>{message}</p>}

      <section style={{ ...cardStyle, marginBottom: '1rem' }} aria-labelledby="category-section-title">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', marginBottom: categoryFormOpen || categories.length ? '1rem' : 0 }}>
          <h2 id="category-section-title" style={{ margin: 0, color: '#172f68', fontSize: '1rem', fontWeight: 800 }}>Category</h2>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            <label htmlFor="category-csv-upload" style={{ ...editButton, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: uploadingCsv ? 'wait' : 'pointer', opacity: uploadingCsv ? 0.65 : 1 }}>
              {uploadingCsv ? 'Importing…' : 'Upload CSV'}
            </label>
            <input id="category-csv-upload" type="file" accept=".csv,text/csv" disabled={uploadingCsv} onChange={handleCsvUpload} style={{ display: 'none' }} />
            <button type="button" onClick={() => { setEditingCategoryId(null); setCategoryName(''); setCategoryFormOpen(true); setErrorMessage(''); setMessage('') }} style={secondaryButton}>+ New</button>
          </div>
        </div>

        {categoryFormOpen && (
          <div style={{ maxWidth: '560px', marginBottom: '1rem' }}>
            <label htmlFor="category-name" style={labelStyle}>Category Name</label>
            <input id="category-name" type="text" autoComplete="off" maxLength={100} value={categoryName} onChange={(event) => setCategoryName(event.target.value)} placeholder="Enter Category Name" style={inputStyle} />
            <div style={{ display: 'flex', gap: '0.65rem', marginTop: '1rem', flexWrap: 'wrap' }}>
              <button type="button" disabled={savingCategory} onClick={() => saveCategory(true)} style={{ ...primaryButton, opacity: savingCategory ? 0.65 : 1 }}>{savingCategory ? 'Saving…' : 'Save & Next'}</button>
              <button type="button" disabled={savingCategory} onClick={() => saveCategory(false)} style={{ ...primaryButton, background: '#0f766e', opacity: savingCategory ? 0.65 : 1 }}>Save</button>
              {editingCategoryId && <button type="button" disabled={savingCategory} onClick={() => { setEditingCategoryId(null); setCategoryName(''); setCategoryFormOpen(false) }} style={editButton}>Cancel</button>}
            </div>
          </div>
        )}

        {loading ? <p style={{ color: '#64748b', fontSize: '0.82rem' }}>Loading categories…</p> : categories.length ? (
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.5rem' }}>
            {categories.map((item) => <li key={item.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', padding: '9px 11px', borderRadius: '8px', background: '#f8fafc', color: '#334155', fontSize: '0.84rem', fontWeight: 650 }}>
              <span>{item.name}</span>
              <button type="button" onClick={() => startCategoryEdit(item)} style={editButton}>Edit</button>
            </li>)}
          </ul>
        ) : <p style={{ margin: 0, color: '#94a3b8', fontSize: '0.82rem' }}>No categories added yet.</p>}
      </section>

      <section style={cardStyle} aria-labelledby="exam-section-title">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', marginBottom: examFormOpen || exams.length ? '1rem' : 0 }}>
          <h2 id="exam-section-title" style={{ margin: 0, color: '#172f68', fontSize: '1rem', fontWeight: 800 }}>Exam Name</h2>
          <button type="button" onClick={() => { setEditingExamId(null); setExamName(''); setExamFormOpen(true); setErrorMessage(''); setMessage('') }} style={secondaryButton}>+ New</button>
        </div>

        {examFormOpen && (
          <div style={{ maxWidth: '560px', marginBottom: '1rem' }}>
            <label htmlFor="exam-category" style={labelStyle}>Select Category</label>
            <select id="exam-category" value={selectedCategory} onChange={(event) => setSelectedCategory(event.target.value)} style={{ ...inputStyle, marginBottom: '1rem' }}>
              <option value="">Select Category</option>
              {categories.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
            <label htmlFor="exam-name" style={labelStyle}>Enter Exam Name</label>
            <input id="exam-name" type="text" autoComplete="off" maxLength={160} value={examName} onChange={(event) => setExamName(event.target.value)} placeholder="e.g. CGL Combined Graduate Level" style={inputStyle} />
            <div style={{ display: 'flex', gap: '0.65rem', marginTop: '1rem', flexWrap: 'wrap' }}>
              <button type="button" disabled={savingExam || !categories.length} onClick={() => saveExam(true)} style={{ ...primaryButton, opacity: savingExam || !categories.length ? 0.65 : 1 }}>{savingExam ? 'Saving…' : 'Save & Next'}</button>
              <button type="button" disabled={savingExam || !categories.length} onClick={() => saveExam(false)} style={{ ...primaryButton, background: '#0f766e', opacity: savingExam || !categories.length ? 0.65 : 1 }}>Save</button>
              {editingExamId && <button type="button" disabled={savingExam} onClick={() => { setEditingExamId(null); setExamName(''); setExamFormOpen(false) }} style={editButton}>Cancel</button>}
            </div>
          </div>
        )}

        {loading ? <p style={{ color: '#64748b', fontSize: '0.82rem' }}>Loading exam names…</p> : exams.length ? (
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.5rem' }}>
            {exams.map((item) => <li key={item.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', padding: '9px 11px', borderRadius: '8px', background: '#f8fafc' }}>
              <div><p style={{ margin: 0, color: '#334155', fontSize: '0.84rem', fontWeight: 700 }}>{item.name}</p><p style={{ margin: '3px 0 0', color: '#94a3b8', fontSize: '0.72rem' }}>{item.categoryName}</p></div>
              <button type="button" onClick={() => startExamEdit(item)} style={editButton}>Edit</button>
            </li>)}
          </ul>
        ) : <p style={{ margin: 0, color: '#94a3b8', fontSize: '0.82rem' }}>No exam names added yet.</p>}
      </section>
    </div>
  )
}
