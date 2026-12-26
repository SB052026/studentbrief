'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { inputStyle, labelStyle } from '@/lib/adminStyles'

export default function ExamCatalogSelect({ value, onChange, onSelect, categoryId, categoryIds, emptyCategoryMessage = 'Select category first' }) {
  const [exams, setExams] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  const hasCategoryFilter = categoryId !== undefined || categoryIds !== undefined
  const selectedCategoryIds = categoryIds !== undefined ? categoryIds : categoryId ? [categoryId] : []
  const hasSelectedCategory = selectedCategoryIds.length > 0

  useEffect(() => {
    let active = true
    async function loadExams() {
      if (hasCategoryFilter && !hasSelectedCategory) {
        setExams([])
        setLoadError('')
        setLoading(false)
        return
      }
      setLoading(true)
      let query = createClient()
        .from('exam_catalog')
        .select('id,name,slug,job_categories(name)')
      if (categoryIds !== undefined) query = query.in('category_id', categoryIds)
      else if (categoryId !== undefined) query = query.eq('category_id', categoryId)
      const { data, error } = await query.order('name', { ascending: true })
      if (!active) return
      setExams(data || [])
      setLoadError(error?.message || '')
      setLoading(false)
    }
    loadExams()
    return () => { active = false }
  }, [categoryId, categoryIds, hasCategoryFilter, hasSelectedCategory])

  return (
    <>
      <label style={labelStyle}>Exam (optional)</label>
      <select value={value || ''} disabled={hasCategoryFilter && (!hasSelectedCategory || loading || Boolean(loadError))} onChange={(event) => { const slug = event.target.value; onChange(slug); onSelect?.(exams.find((item) => item.slug === slug) || null) }} style={inputStyle}>
        <option value="">{hasCategoryFilter && !hasSelectedCategory ? emptyCategoryMessage : loading ? 'Loading exams…' : 'Not assigned'}</option>
        {exams.map((item) => (
          <option key={item.id} value={item.slug}>
            {item.job_categories?.name ? `${item.job_categories.name} · ` : ''}{item.name}
          </option>
        ))}
      </select>
      {loadError ? <small role="alert" style={{ color: '#b91c1c' }}>Exam list load nahi hui: {loadError}</small> : null}
      {(!hasCategoryFilter || hasSelectedCategory) && !loading && !loadError && exams.length === 0 ? (
        <small style={{ color: '#64748b' }}>Admin Exam Catalog mein pehle exam add karein.</small>
      ) : null}
    </>
  )
}
