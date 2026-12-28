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

function belongsToDepartment(examSlug, department) {
  const storedDepartment = String(examSlug || '').split('__')[0].toLowerCase()
  return Boolean(storedDepartment && storedDepartment === String(department || '').toLowerCase())
}

function getSafePdfUrl(value) {
  try {
    const url = new URL(value)
    const isSupabaseStorage = url.hostname === 'baccijzgsxiuyuyiqdgm.supabase.co'
    return url.protocol === 'https:' && isSupabaseStorage && url.pathname.toLowerCase().endsWith('.pdf') ? url.toString() : null
  } catch {
    return null
  }
}

function getSyllabusTitle(resource, fallbackTitle) {
  const source = String(resource?.exam_name || resource?.title || fallbackTitle || 'Exam').trim()
  const examName = source.replace(/\s+syllabus\b/ig, '').replace(/\s+/g, ' ').trim()
  return `${examName || 'Exam'} Syllabus`
}

export default async function SyllabusDetailPage({ params, searchParams }) {
  const { category, id } = await params
  const query = searchParams ? await searchParams : {}
  const viewMode = query.view === '1'

  if (!UUID_PATTERN.test(id) || !/^[a-z0-9_-]{1,120}$/i.test(category)) notFound()

  const supabase = await createClient()
  const { data: directResource } = await supabase
    .from('syllabus')
    .select('id, title, exam_slug, exam_name, description, content, file_url, resource_type, created_at')
    .eq('id', id)
    .maybeSingle()

  let resource = null
  let examTitle = ''

  if (directResource) {
    if (directResource.resource_type !== 'syllabus' || !belongsToDepartment(directResource.exam_slug, category)) {
      notFound()
    }

    resource = directResource
    examTitle = directResource.exam_name || directResource.title || 'Exam'
  } else {
    // Keep older URLs that contain a jobs table ID working.
    const { data: job } = await supabase
      .from('jobs')
      .select('id, title, exam_slug, job_categories!inner(name, slug)')
      .eq('id', id)
      .eq('job_categories.slug', category)
      .maybeSingle()

    if (!job) notFound()

    examTitle = job.title
    const examSlug = job.exam_slug || makeExamSlug(job.title)
    const { data: legacySyllabus } = await supabase
      .from('syllabus')
      .select('id, title, exam_slug, exam_name, description, content, file_url, resource_type, created_at')
      .eq('exam_slug', `${category}__${examSlug}`)
      .eq('resource_type', 'syllabus')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()

    resource = legacySyllabus
  }

  if (!resource) notFound()

  const displayTitle = getSyllabusTitle(resource, examTitle)
  const hasViewContent = Boolean(resource.content?.trim())
  const safePdfUrl = getSafePdfUrl(resource.file_url)
  const hasDownloadPdf = Boolean(safePdfUrl)
  const viewHref = `/syllabus-explorer/${category}/${id}?view=1`
  const pdfEndpoint = `/api/syllabus/${resource.id}/download?department=${encodeURIComponent(category)}`
  const viewPdfHref = hasDownloadPdf ? `${pdfEndpoint}&inline=1` : undefined
  const downloadHref = hasDownloadPdf ? pdfEndpoint : undefined

  return (
    <div className="page-wrapper">
      <Navbar />
      <main className="sb-page-container sb-detail-page">
        <div style={{ marginBottom: '1rem', fontSize: '.8rem' }}>
          <Link href="/syllabus-explorer" style={{ color: '#17365d', textDecoration: 'none', fontWeight: 700 }}>All Syllabuses</Link>
          <span style={{ color: '#94a3b8', margin: '0 .45rem' }}>/</span>
          <span style={{ color: '#617187' }}>{displayTitle}</span>
        </div>

        {viewMode ? (
          <section style={{ background: '#fff', border: '1px solid #e3e8ef', borderRadius: '14px', padding: '1.1rem' }}>
            <h1 style={{ fontSize: '1.2rem', fontWeight: 900, color: '#17365d', marginBottom: '.75rem' }}>{displayTitle}</h1>
            {resource.description ? <p style={{ color: '#617187', lineHeight: 1.7, marginBottom: '.75rem', whiteSpace: 'pre-wrap' }}>{resource.description}</p> : null}
            {hasViewContent ? (
              <div style={{ whiteSpace: 'pre-wrap', lineHeight: 1.8, color: '#26364a' }}>{resource.content}</div>
            ) : safePdfUrl ? (
              <a
                href={viewPdfHref}
                target="_blank"
                rel="noopener noreferrer"
                style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', minHeight: '44px', padding: '.7rem 1.1rem', borderRadius: '9px', background: '#17365d', color: '#fff', textDecoration: 'none', fontWeight: 700 }}
              >
                Open PDF
              </a>
            ) : (
              <p style={{ color: '#64748b' }}>Admin ne abhi TXT content ya PDF upload nahi ki hai.</p>
            )}
            <Link href={`/syllabus-explorer/${category}/${id}`} style={{ display: 'inline-flex', marginTop: '1rem', color: '#17365d', fontWeight: 700, textDecoration: 'none' }}>Back to syllabus</Link>
          </section>
        ) : (
          <>
            <header style={{ background: '#17365d', borderRadius: '16px', padding: '1.25rem', marginBottom: '1rem' }}>
              <h1 style={{ fontSize: '1.2rem', fontWeight: 900, color: '#fff' }}>{displayTitle}</h1>
            </header>

            <section aria-labelledby="exam-information-heading" style={{ background: '#fff', border: '1px solid #e3e8ef', borderRadius: '14px', padding: '1.1rem' }}>
              <h2 id="exam-information-heading" style={{ fontSize: '1rem', fontWeight: 800, color: '#17365d', marginBottom: '.5rem' }}>Exam Information</h2>
              <p style={{ color: resource.description ? '#26364a' : '#64748b', lineHeight: 1.7, whiteSpace: 'pre-wrap' }}>
                {resource.description || 'Exam information has not been added by the admin yet.'}
              </p>
            </section>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '.75rem', marginTop: '1rem' }}>
              <a
                href={safePdfUrl ? viewPdfHref : viewHref}
                target={safePdfUrl ? '_blank' : undefined}
                rel={safePdfUrl ? 'noopener noreferrer' : undefined}
                style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', minHeight: '44px', padding: '.7rem 1.1rem', borderRadius: '9px', background: '#17365d', color: '#fff', textDecoration: 'none', fontWeight: 700 }}
              >
                View
              </a>
              {downloadHref ? (
                <a href={downloadHref} style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', minHeight: '44px', padding: '.7rem 1.1rem', borderRadius: '9px', background: '#e97836', color: '#fff', textDecoration: 'none', fontWeight: 700 }}>Download</a>
              ) : (
                <span aria-disabled="true" style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', minHeight: '44px', padding: '.7rem 1.1rem', borderRadius: '9px', background: '#94a3b8', color: '#fff', fontWeight: 700, cursor: 'not-allowed' }}>Download</span>
              )}
            </div>
          </>
        )}
      </main>
      <Footer />
    </div>
  )
}
