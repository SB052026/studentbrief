import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

function makeExamSlug(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
}

export default async function SyllabusDetailPage({ params, searchParams }) {
  const { category, id } = await params
  const query = searchParams ? await searchParams : {}
  const viewMode = query.view === '1'
  const supabase = await createClient()

  const { data: job } = await supabase
    .from('jobs')
    .select('id, title, exam_slug, job_categories!inner(name, slug)')
    .eq('id', id)
    .eq('job_categories.slug', category)
    .maybeSingle()

  if (!job) notFound()

  const examSlug = job.exam_slug || makeExamSlug(job.title)
  const compoundSlug = `${category}__${examSlug}`
  const { data: syllabus } = await supabase
    .from('syllabus')
    .select('id, title, exam_name, description, content, file_url')
    .eq('exam_slug', compoundSlug)
    .eq('resource_type', 'syllabus')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  const hasSyllabus = Boolean(syllabus?.content || syllabus?.file_url)
  const downloadHref = `/api/syllabus/${job.id}/download?department=${encodeURIComponent(category)}&exam=${encodeURIComponent(examSlug)}`

  return (
    <div className="page-wrapper">
      <Navbar />
      <main className="sb-page-container sb-detail-page">
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '.75rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
          <Link href="/syllabus-explorer" style={{ color: '#17365d', textDecoration: 'none' }}>Syllabus</Link>
          <span style={{ color: '#94a3b8' }}>→</span>
          <Link href={`/syllabus-explorer/${category}`} style={{ color: '#17365d', textDecoration: 'none' }}>{job.job_categories.name}</Link>
          <span style={{ color: '#94a3b8' }}>→</span>
          <span style={{ color: '#617187' }}>{job.title}</span>
        </div>

        <section style={{ background: '#17365d', borderRadius: '16px', padding: '1.25rem', marginBottom: '1rem' }}>
          <h1 style={{ fontSize: '1.2rem', fontWeight: 900, color: '#fff' }}>{job.title}</h1>
          <p style={{ color: 'rgba(255,255,255,.82)', fontSize: '.8rem', marginTop: '.35rem' }}>{job.job_categories.name} · Syllabus</p>
        </section>

        {viewMode ? (
          <section style={{ background: '#fff', border: '1px solid #e3e8ef', borderRadius: '14px', padding: '1.1rem' }}>
            <h2 style={{ fontSize: '1rem', fontWeight: 800, marginBottom: '.75rem', color: '#17365d' }}>{syllabus?.title || `${job.title} Syllabus`}</h2>
            {syllabus?.description ? <p style={{ color: '#617187', lineHeight: 1.7, marginBottom: '.75rem' }}>{syllabus.description}</p> : null}
            {syllabus?.content ? <div style={{ whiteSpace: 'pre-wrap', lineHeight: 1.8, color: '#26364a' }}>{syllabus.content}</div> : null}
            {syllabus?.file_url ? <iframe title={`${job.title} syllabus PDF`} src={syllabus.file_url} style={{ width: '100%', height: '75vh', minHeight: '480px', border: '1px solid #e3e8ef', borderRadius: '10px', marginTop: '1rem' }} /> : null}
            {!hasSyllabus ? <p style={{ color: '#64748b' }}>Is exam ka syllabus abhi upload nahi hua hai.</p> : null}
            <Link href={`/syllabus-explorer/${category}/${id}`} style={{ display: 'inline-flex', marginTop: '1rem', color: '#17365d', fontWeight: 700, textDecoration: 'none' }}>← Back to exam</Link>
          </section>
        ) : (
          <section style={{ background: '#fff', border: '1px solid #e3e8ef', borderRadius: '14px', padding: '1.1rem' }}>
            <h2 style={{ fontSize: '1rem', fontWeight: 800, color: '#17365d' }}>Syllabus</h2>
            {syllabus?.description ? <p style={{ color: '#617187', lineHeight: 1.7, marginTop: '.5rem' }}>{syllabus.description}</p> : null}
            {!hasSyllabus ? <p style={{ color: '#64748b', marginTop: '.6rem', fontSize: '.85rem' }}>Syllabus content abhi upload nahi hua hai. Admin panel se is department aur exam ka syllabus add karein.</p> : null}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '.75rem', marginTop: '1rem' }}>
              <Link href={`/syllabus-explorer/${category}/${id}?view=1`} aria-disabled={!hasSyllabus} style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', minHeight: '44px', padding: '.7rem 1.1rem', borderRadius: '9px', background: hasSyllabus ? '#17365d' : '#94a3b8', color: '#fff', textDecoration: 'none', fontWeight: 700, pointerEvents: hasSyllabus ? 'auto' : 'none' }}>View Syllabus</Link>
              <a href={hasSyllabus ? downloadHref : undefined} aria-disabled={!hasSyllabus} style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', minHeight: '44px', padding: '.7rem 1.1rem', borderRadius: '9px', background: hasSyllabus ? '#e97836' : '#94a3b8', color: '#fff', textDecoration: 'none', fontWeight: 700, pointerEvents: hasSyllabus ? 'auto' : 'none' }}>Download Syllabus</a>
            </div>
          </section>
        )}
      </main>
      <Footer />
    </div>
  )
}
