import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

function makeExamSlug(value) {
  return String(value || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '')
}

export async function GET(request, { params }) {
  const { id } = await params
  const { searchParams } = new URL(request.url)
  const department = searchParams.get('department') || ''
  const exam = searchParams.get('exam') || ''

  if (!/^[a-z0-9&()/_-]{1,120}$/i.test(department) || !/^[a-z0-9_]{1,120}$/i.test(exam)) {
    return NextResponse.json({ error: 'Invalid syllabus reference' }, { status: 400 })
  }

  const supabase = await createClient()
  const { data: job } = await supabase
    .from('jobs')
    .select('id, title, job_categories!inner(slug)')
    .eq('id', id)
    .eq('job_categories.slug', department)
    .maybeSingle()

  if (!job) return NextResponse.json({ error: 'Exam not found' }, { status: 404 })
  const expectedExam = exam || makeExamSlug(job.title)
  const { data: syllabus } = await supabase
    .from('syllabus')
    .select('title, content, file_url')
    .eq('exam_slug', `${department}__${expectedExam}`)
    .eq('resource_type', 'syllabus')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (!syllabus) return NextResponse.json({ error: 'Syllabus not found' }, { status: 404 })

  if (syllabus.file_url) {
    try {
      const fileUrl = new URL(syllabus.file_url)
      if (fileUrl.protocol === 'https:') return NextResponse.redirect(fileUrl)
    } catch {
      // Fall back to text content when the stored URL is invalid.
    }
  }

  if (!syllabus.content) return NextResponse.json({ error: 'Syllabus file is not available' }, { status: 404 })

  const filename = `${makeExamSlug(syllabus.title || job.title)}-syllabus.txt`
  return new Response(syllabus.content, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}
