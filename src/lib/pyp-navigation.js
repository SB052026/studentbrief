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

export function getPyqExamLabel(papers = []) {
  const name = String(papers[0]?.exam_name || papers[0]?.exam_slug || 'Exam')
  const withoutYear = name.replace(/\s+(?:19|20)\d{2}\b.*$/i, '').trim()
  return withoutYear || name.replace(/[_-]+/g, ' ')
}

async function getMappedPapers(categoryId) {
  const supabase = await createServerClient()
  const { data: mappings, error: mapError } = await supabase
    .from('pyp_department_map')
    .select('pyp_id')
    .eq('job_category_id', categoryId)

  if (mapError) {
    console.error('PYQ category mapping lookup failed:', mapError.message)
    return { papers: [], error: true }
  }

  const ids = [...new Set((mappings || []).map((row) => row.pyp_id).filter(Boolean))]
  if (!ids.length) return { papers: [], error: false }

  const { data: papers, error: paperError } = await supabase
    .from('pyp')
    .select('id, exam_name, exam_slug, year, duration_minutes, file_url, description, created_at')
    .in('id', ids)
    .order('year', { ascending: false })
    .order('created_at', { ascending: false })

  if (paperError) {
    console.error('PYQ paper lookup failed:', paperError.message)
    return { papers: [], error: true }
  }

  return { papers: papers || [], error: false }
}

export async function getPyqCategories() {
  const supabase = await createServerClient()
  const { data: mappings, error: mapError } = await supabase
    .from('pyp_department_map')
    .select('job_category_id')

  if (mapError) {
    console.error('PYQ category list lookup failed:', mapError.message)
    return { categories: [], error: true }
  }

  const ids = [...new Set((mappings || []).map((row) => row.job_category_id).filter(Boolean))]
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
  const result = await getMappedPapers(category.id)
  return { category, papers: result.papers, error: result.error }
}

export async function getPyqExamData(categorySlug, examSlug) {
  const categoryData = await getPyqCategoryData(categorySlug)
  if (!categoryData) return null

  const papers = categoryData.papers.filter((paper) => getPyqExamKey(paper) === examSlug)
  if (!papers.length) return null

  return {
    ...categoryData,
    examSlug,
    examName: getPyqExamLabel(papers),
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
