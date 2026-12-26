'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { inputStyle, labelStyle } from '@/lib/adminStyles'

export default function ExamCatalogSelect({ value, onChange, onSelect, categoryId }) {
  const [exams, setExams] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  useEffect(() => {
    let active = true
    async function loadExams() {
      if (categoryId !== undefined && !categoryId) {
        setExams([])
        setLoadError('')
        setLoading(false)
        return
      }
      setLoading(true)
      let query = createClient()
        .from('exam_catalog')
        .select('id,name,slug,job_categories(name)')
      if (categoryId !== undefined) query = query.eq('category_id', categoryId)
      const { data, error } = await query.order('name', { ascending: true })
      if (!active) return
      setExams(data || [])
      setLoadError(error?.message || '')
      setLoading(false)
    }
    loadExams()
    return () => { active = false }
  }, [categoryId])

  return (
    <>
      <label style={labelStyle}>Exam (optional)</label>
      <select value={value || ''} disabled={categoryId !== undefined && (!categoryId || loading || Boolean(loadError))} onChange={(event) => { const slug = event.target.value; onChange(slug); onSelect?.(exams.find((item) => item.slug === slug) || null) }} style={inputStyle}>
        <option value="">{categoryId !== undefined && !categoryId ? 'Select category first' : loading ? 'Loading exams…' : 'Not assigned'}</option>
        {exams.map((item) => (
          <option key={item.id} value={item.slug}>
            {item.job_categories?.name ? `${item.job_categories.name} · ` : ''}{item.name}
          </option>
        ))}
      </select>
      {loadError ? <small role="alert" style={{ color: '#b91c1c' }}>Exam list load nahi hui: {loadError}</small> : null}
      {(categoryId === undefined || categoryId) && !loading && !loadError && exams.length === 0 ? (
        <small style={{ color: '#64748b' }}>Admin Exam Catalog mein pehle exam add karein.</small>
      ) : null}
    </>
  )
}
