import 'server-only'

import { createClient as createServerClient } from '@/lib/supabase/server'
import { createClient as createSupabaseClient } from '@supabase/supabase-js'

function slugify(value) {
  return String(value || '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/\b(?:19|20)\d{2}\b/g, ' ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export function getPyqExamKey(paper) {
  return slugify(paper?.exam_slug || paper?.exam_name)
}

export function getPyqCategoryLabel(category) {
  return String(category?.full_name || category?.short_name || category?.name || 'Exam Category')
    .replace(/(?:\s*-\s*|\s+)jobs$/i, '')
    .trim()
}

async function getPapersForCategory(supabase, categoryId, exams) {
  const { data: mappings, error: mapError } = await supabase
    .from('pyp_department_map')
    .select('pyp_id')
    .eq('job_category_id', categoryId)

  if (mapError) {
    console.error('PYQ category mapping lookup failed:', mapError.message)
    return { papers: [], error: true }
  }

  const ids = [...new Set((mappings || []).map((row) => row.pyp_id).filter(Boolean))]
  const examSlugs = [...new Set((exams || []).map((exam) => exam.slug).filter(Boolean))]
  const queries = []

  if (ids.length) {
    queries.push(supabase.from('pyp')
      .select('id, exam_name, exam_slug, year, duration_minutes, file_url, description, created_at')
      .in('id', ids))
  }
  if (examSlugs.length) {
    queries.push(supabase.from('pyp')
      .select('id, exam_name, exam_slug, year, duration_minutes, file_url, description, created_at')
      .in('exam_slug', examSlugs))
  }

  if (!queries.length) return { papers: [], error: false }
  const results = await Promise.all(queries)
  if (results.some((result) => result.error)) {
    console.error('PYQ paper lookup failed:', results.find((result) => result.error)?.error?.message)
    return { papers: [], error: true }
  }

  const unique = new Map()
  for (const result of results) {
    for (const paper of result.data || []) unique.set(paper.id, paper)
  }
  const papers = [...unique.values()].sort((a, b) =>
    Number(b.year || 0) - Number(a.year || 0) ||
    new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
  )
  return { papers, error: false }
}

export async function getPyqCategories() {
  const supabase = await createServerClient()
  const { data: exams, error: examError } = await supabase
    .from('exam_catalog')
    .select('category_id')
    .eq('is_active', true)

  if (examError) {
    console.error('PYQ exam catalog lookup failed:', examError.message)
    return { categories: [], error: true }
  }

  const ids = [...new Set((exams || []).map((row) => row.category_id).filter(Boolean))]
  if (!ids.length) return { categories: [], error: false }

  const { data, error } = await supabase
    .from('job_categories')
    .select('id, name, slug, icon, full_name, short_name')
    .in('id', ids)
    .order('name')

  if (error) {
    console.error('PYQ category details lookup failed:', error.message)
    return { categories: [], error: true }
  }

  return { categories: data || [], error: false }
}

export async function getPyqCategoryData(categorySlug) {
  const supabase = await createServerClient()
  const { data: category, error } = await supabase
    .from('job_categories')
    .select('id, name, slug, icon, full_name, short_name')
    .eq('slug', categorySlug)
    .maybeSingle()

  if (error || !category) return null

  const { data: exams, error: examError } = await supabase
    .from('exam_catalog')
    .select('id, name, slug')
    .eq('category_id', category.id)
    .eq('is_active', true)
    .order('name')

  if (examError) {
    console.error('PYQ exam list lookup failed:', examError.message)
    return { category, exams: [], papers: [], error: true }
  }

  const result = await getPapersForCategory(supabase, category.id, exams || [])
  return { category, exams: exams || [], papers: result.papers, error: result.error }
}

export async function getPyqExamData(categorySlug, examSlug) {
  const categoryData = await getPyqCategoryData(categorySlug)
  if (!categoryData) return null

  const exam = categoryData.exams.find((item) => slugify(item.slug) === examSlug)
  if (!exam) return null

  const papers = categoryData.papers.filter((paper) => slugify(paper.exam_slug) === examSlug)
  return {
    ...categoryData,
    exam,
    examSlug,
    examName: exam.name,
    papers,
  }
}

function getAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) return null
  return createSupabaseClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
}

export async function getPyqSubjects(papers = []) {
  const ids = [...new Set(papers.map((paper) => paper.id).filter(Boolean))]
  if (!ids.length) return []

  const admin = getAdminClient()
  if (!admin) {
    console.error('PYQ subject lookup is unavailable because server credentials are missing.')
    return []
  }

  const { data, error } = await admin
    .from('pyp_questions')
    .select('category')
    .in('pyp_id', ids)
    .not('category', 'is', null)
    .limit(5000)

  if (error) {
    console.error('PYQ subject lookup failed:', error.message)
    return []
  }

  return [...new Set((data || []).map((row) => String(row.category || '').trim()).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b))
}

export async function getPyqPapersForSubject(papers = [], subject) {
  const ids = [...new Set(papers.map((paper) => paper.id).filter(Boolean))]
  if (!ids.length || !subject) return []

  const admin = getAdminClient()
  if (!admin) return []

  const { data, error } = await admin
    .from('pyp_questions')
    .select('pyp_id')
    .in('pyp_id', ids)
    .eq('category', subject)
    .limit(5000)

  if (error) {
    console.error('PYQ subject paper lookup failed:', error.message)
    return []
  }

  const paperIds = new Set((data || []).map((row) => row.pyp_id))
  return papers.filter((paper) => paperIds.has(paper.id))
}

export function getPyqInstructionHref(paper, { subject, backHref } = {}) {
  const query = new URLSearchParams()
  if (paper.exam_slug) query.set('exam', paper.exam_slug)
  if (subject) query.set('subject', subject)
  if (backHref) query.set('back', backHref)
  const suffix = query.toString()
  return `/dashboard/pyp/${encodeURIComponent(paper.id)}/instructions${suffix ? `?${suffix}` : ''}`
}
