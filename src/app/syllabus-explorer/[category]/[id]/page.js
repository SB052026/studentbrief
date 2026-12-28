import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

function makeExamSlug(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
}

function belongsToCategory(examSlug, category) {
  const slug = String(examSlug || '').toLowerCase()
  const normalizedCategory = String(category || '').toLowerCase()
  return Boolean(slug && normalizedCategory && (slug.startsWith(`${normalizedCategory}__`) || slug.startsWith(`${normalizedCategory}_`)))
}

function getSafePdfUrl(value) {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && url.pathname.toLowerCase().endsWith('.pdf') ? url.toString() : null
  } catch {
    return null
  }
}

export default async function SyllabusDetailPage({ params, searchParams }) {
  const { category, id } = await params
  const query = searchParams ? await searchParams : {}
  const viewMode = query.view === '1'

  if (!UUID_PATTERN.test(id) || !/^[a-z0-9_-]{1,120}$/i.test(category)) notFound()

  const supabase = await createClient()
  const { data: categoryInfo } = await supabase
    .from('job_categories')
    .select('id, name, slug')
    .eq('slug', category)
    .maybeSingle()

  if (!categoryInfo) notFound()

  // New exam dashboard links carry syllabus table IDs directly.
  const { data: directResource } = await supabase
    .from('syllabus')
    .select('id, title, exam_slug, exam_name, description, content, file_url, resource_type, created_at')
    .eq('id', id)
    .maybeSingle()

  let resource = null
  let examTitle = ''

  if (directResource) {
    const { data: departmentMapping } = await supabase
      .from('syllabus_department_map')
      .select('syllabus_id')
      .eq('syllabus_id', directResource.id)
      .eq('job_category_id', categoryInfo.id)
      .limit(1)
      .maybeSingle()

    if (
      !departmentMapping ||
      !['syllabus', 'exam_pattern'].includes(directResource.resource_type)
    ) {
      notFound()
    }

    resource = directResource
    examTitle = directResource.exam_name || directResource.title || categoryInfo.name
  } else {
    // Keep the older category listing URLs working; those contain jobs table IDs.
    const { data: job } = await supabase
      .from('jobs')
      .select('id, title, exam_slug, job_categories!inner(name, slug)')
      .eq('id', id)
      .eq('job_categories.slug', category)
      .maybeSingle()

    if (!job) notFound()

    examTitle = job.title
    const examSlug = job.exam_slug || makeExamSlug(job.title)
    const compoundSlug = `${category}__${examSlug}`

    const { data: legacySyllabus } = await supabase
      .from('syllabus')
      .select('id, title, exam_slug, exam_name, description, content, file_url, resource_type, created_at')
      .eq('exam_slug', compoundSlug)
      .eq('resource_type', 'syllabus')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()

    resource = legacySyllabus
  }

  const resourceType = resource?.resource_type || 'syllabus'
  const resourceLabel = resourceType === 'exam_pattern' ? 'Exam Pattern' : 'Syllabus'
  const hasViewContent = Boolean(resource?.content?.trim())
  const hasDownloadPdf = Boolean(getSafePdfUrl(resource?.file_url))
  const downloadHref = hasDownloadPdf
    ? `/api/syllabus/${resource.id}/download?department=${encodeURIComponent(category)}`
    : undefined
  const detailHref = `/syllabus-explorer/${category}/${id}`

  return (
    <div className="page-wrapper">
      <Navbar />
      <main className="sb-page-container sb-detail-page">
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '.75rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
          <Link href="/syllabus-explorer" style={{ color: '#17365d', textDecoration: 'none' }}>Syllabus</Link>
          <span style={{ color: '#94a3b8' }}></span>
          <Link href={`/syllabus-explorer/${category}`} style={{ color: '#17365d', textDecoration: 'none' }}>{categoryInfo.name}</Link>
          <span style={{ color: '#94a3b8' }}></span>
          <span style={{ color: '#617187' }}>{resource?.title || examTitle}</span>
        </div>

        <section style={{ background: '#17365d', borderRadius: '16px', padding: '1.25rem', marginBottom: '1rem' }}>
          <h1 style={{ fontSize: '1.2rem', fontWeight: 900, color: '#fff' }}>{resource?.title || `${examTitle} ${resourceLabel}`}</h1>
          <p style={{ color: 'rgba(255,255,255,.82)', fontSize: '.8rem', marginTop: '.35rem' }}>{categoryInfo.name} · {resourceLabel}</p>
        </section>

        {viewMode ? (
          <section style={{ background: '#fff', border: '1px solid #e3e8ef', borderRadius: '14px', padding: '1.1rem' }}>
            <h2 style={{ fontSize: '1rem', fontWeight: 800, marginBottom: '.75rem', color: '#17365d' }}>{resource?.title || `${examTitle} ${resourceLabel}`}</h2>
            {resource?.description ? <p style={{ color: '#617187', lineHeight: 1.7, marginBottom: '.75rem' }}>{resource.description}</p> : null}
            {hasViewContent ? <div style={{ whiteSpace: 'pre-wrap', lineHeight: 1.8, color: '#26364a' }}>{resource.content}</div> : <p style={{ color: '#64748b' }}>{resourceLabel} ka written content abhi add nahi hua hai.</p>}
            <Link href={detailHref} style={{ display: 'inline-flex', marginTop: '1rem', color: '#17365d', fontWeight: 700, textDecoration: 'none' }}> Back to {resourceLabel}</Link>
          </section>
        ) : (
          <section style={{ background: '#fff', border: '1px solid #e3e8ef', borderRadius: '14px', padding: '1.1rem' }}>
            <h2 style={{ fontSize: '1rem', fontWeight: 800, color: '#17365d' }}>{resourceLabel}</h2>
            {resource?.description ? <p style={{ color: '#617187', lineHeight: 1.7, marginTop: '.5rem' }}>{resource.description}</p> : null}
            {!hasViewContent && !hasDownloadPdf ? <p style={{ color: '#64748b', marginTop: '.6rem', fontSize: '.85rem' }}>{resourceLabel} ka text aur PDF abhi add nahi hue hain.</p> : null}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '.75rem', marginTop: '1rem' }}>
              <Link href={hasViewContent ? `${detailHref}?view=1` : detailHref} aria-disabled={!hasViewContent} style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', minHeight: '44px', padding: '.7rem 1.1rem', borderRadius: '9px', background: hasViewContent ? '#17365d' : '#94a3b8', color: '#fff', textDecoration: 'none', fontWeight: 700, pointerEvents: hasViewContent ? 'auto' : 'none' }}>View {resourceLabel}</Link>
              <a href={downloadHref} aria-disabled={!hasDownloadPdf} style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', minHeight: '44px', padding: '.7rem 1.1rem', borderRadius: '9px', background: hasDownloadPdf ? '#e97836' : '#94a3b8', color: '#fff', textDecoration: 'none', fontWeight: 700, pointerEvents: hasDownloadPdf ? 'auto' : 'none' }}>Download PDF</a>
            </div>
          </section>
        )}
      </main>
      <Footer />
    </div>
  )
}
