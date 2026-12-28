import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

function hasSafePdfUrl(value) {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && url.pathname.toLowerCase().endsWith('.pdf')
  } catch {
    return false
  }
}

export default async function SyllabusDetailPage({ params }) {
  const { id } = await params

  if (!UUID_PATTERN.test(id)) notFound()

  const supabase = await createClient()
  const { data: resource, error } = await supabase
    .from('syllabus')
    .select('id, title, exam_name, description, content, file_url, resource_type, created_at')
    .eq('id', id)
    .maybeSingle()

  if (error || !resource || !['syllabus', 'exam_pattern'].includes(resource.resource_type)) {
    notFound()
  }

  const resourceLabel = resource.resource_type === 'exam_pattern' ? 'Exam Pattern' : 'Syllabus'
  const hasContent = Boolean(resource.content?.trim())
  const hasPdf = hasSafePdfUrl(resource.file_url)
  const viewHref = hasPdf ? `/api/syllabus/${resource.id}/view` : null
  const downloadHref = hasPdf ? `/api/syllabus/${resource.id}/download` : null

  return (
    <div className="page-wrapper">
      <Navbar />
      <main className="sb-page-container sb-detail-page">
        <div style={{ marginBottom: '1rem', fontSize: '.78rem' }}>
          <Link href="/syllabus" style={{ color: '#17365d', textDecoration: 'none' }}>All Syllabuses</Link>
        </div>

        <section style={{ background: '#17365d', borderRadius: '16px', padding: '1.25rem', marginBottom: '1rem', textAlign: 'center' }}>
          <h1 style={{ fontSize: '1.2rem', fontWeight: 900, color: '#fff', textAlign: 'center' }}>{resource.title}</h1>
          <p style={{ color: 'rgba(255,255,255,.82)', fontSize: '.8rem', marginTop: '.35rem', textAlign: 'center' }}>
            {resource.exam_name || resourceLabel}
          </p>
        </section>

        <section style={{ background: '#fff', border: '1px solid #e3e8ef', borderRadius: '14px', padding: '1.1rem', textAlign: 'center' }}>
          <h2 style={{ fontSize: '1rem', fontWeight: 800, color: '#17365d', textAlign: 'center' }}>{resourceLabel}</h2>
          {resource.description ? (
            <p style={{ color: '#617187', lineHeight: 1.7, marginTop: '.5rem', textAlign: 'center' }}>{resource.description}</p>
          ) : null}

          {hasContent ? (
            <div style={{ whiteSpace: 'pre-wrap', lineHeight: 1.8, color: '#26364a', marginTop: '.75rem', textAlign: 'center' }}>
              {resource.content}
            </div>
          ) : (
            <p style={{ color: '#64748b', marginTop: '.6rem', fontSize: '.85rem', textAlign: 'center' }}>
              {resourceLabel} ka written content abhi add nahi hua hai.
            </p>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '10px', marginTop: '1rem' }}>
            {hasPdf ? (
              <a href={viewHref} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '44px', padding: '.7rem 1rem', borderRadius: '9px', background: '#1a3c8f', color: '#fff', textDecoration: 'none', fontWeight: 800 }}>View</a>
            ) : (
              <span aria-disabled="true" title="PDF not available" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '44px', padding: '.7rem 1rem', borderRadius: '9px', background: '#94a3b8', color: '#fff', fontWeight: 800 }}>View</span>
            )}
            {downloadHref ? (
              <a href={downloadHref} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '44px', padding: '.7rem 1rem', borderRadius: '9px', background: '#15803d', color: '#fff', textDecoration: 'none', fontWeight: 800 }}>Download</a>
            ) : (
              <span aria-disabled="true" title="PDF not available" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '44px', padding: '.7rem 1rem', borderRadius: '9px', background: '#94a3b8', color: '#fff', fontWeight: 800 }}>Download</span>
            )}
          </div>
        </section>
      </main>
      <Footer />
    </div>
  )
}
