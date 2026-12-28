import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

function makeExamSlug(value) {
  return String(value || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '')
}

function belongsToCategory(examSlug, department) {
  const slug = String(examSlug || '').toLowerCase()
  const normalizedDepartment = String(department || '').toLowerCase()
  return Boolean(slug && normalizedDepartment && (slug.startsWith(`${normalizedDepartment}__`) || slug.startsWith(`${normalizedDepartment}_`)))
}

function getSafePdfUrl(value) {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && url.pathname.toLowerCase().endsWith('.pdf') ? url : null
  } catch {
    return null
  }
}

export async function GET(request, { params }) {
  const { id } = await params
  const { searchParams } = new URL(request.url)
  const department = searchParams.get('department') || ''
  const exam = searchParams.get('exam') || ''

  if (
    !UUID_PATTERN.test(id) ||
    !/^[a-z0-9_-]{1,120}$/i.test(department) ||
    (exam && !/^[a-z0-9_]{1,120}$/i.test(exam))
  ) {
    return NextResponse.json({ error: 'Invalid syllabus reference' }, { status: 400 })
  }

  const supabase = await createClient()

  // New dashboard URLs use the syllabus table's own record ID.
  const { data: directResource } = await supabase
    .from('syllabus')
    .select('id, title, exam_slug, file_url, resource_type')
    .eq('id', id)
    .maybeSingle()

  let resource = null

  if (directResource) {
    const { data: categoryInfo } = await supabase
      .from('job_categories')
      .select('id')
      .eq('slug', department)
      .maybeSingle()

    if (!categoryInfo || !['syllabus', 'exam_pattern'].includes(directResource.resource_type)) {
      return NextResponse.json({ error: 'Resource not found' }, { status: 404 })
    }

    const { data: departmentMapping } = await supabase
      .from('syllabus_department_map')
      .select('syllabus_id')
      .eq('syllabus_id', directResource.id)
      .eq('job_category_id', categoryInfo.id)
      .limit(1)
      .maybeSingle()

    if (!departmentMapping) {
      return NextResponse.json({ error: 'Resource not found' }, { status: 404 })
    }

    resource = directResource
  } else {
    // Backward compatibility for older category pages whose URLs contain jobs IDs.
    const { data: job } = await supabase
      .from('jobs')
      .select('id, title, job_categories!inner(slug)')
      .eq('id', id)
      .eq('job_categories.slug', department)
      .maybeSingle()

    if (!job) return NextResponse.json({ error: 'Exam not found' }, { status: 404 })

    const expectedExam = exam || makeExamSlug(job.title)
    const { data: legacySyllabus } = await supabase
      .from('syllabus')
      .select('id, title, file_url, resource_type')
      .eq('exam_slug', `${department}__${expectedExam}`)
      .eq('resource_type', 'syllabus')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()

    resource = legacySyllabus
  }

  if (!resource) return NextResponse.json({ error: 'Resource not found' }, { status: 404 })

  const fileUrl = getSafePdfUrl(resource.file_url)
  if (!fileUrl) {
    return NextResponse.json({ error: 'Uploaded PDF is not available' }, { status: 404 })
  }

  const safeTitle = makeExamSlug(resource.title) || 'studentbrief-resource'
  const suffix = resource.resource_type === 'exam_pattern' ? 'exam-pattern' : 'syllabus'
  const fileName = `${safeTitle}-${suffix}.pdf`
  if (fileUrl.hostname.endsWith('.supabase.co')) {
    fileUrl.searchParams.set('download', fileName)
  }

  const response = NextResponse.redirect(fileUrl)
  response.headers.set('Cache-Control', 'no-store')
  response.headers.set('X-Content-Type-Options', 'nosniff')
  return response
}
