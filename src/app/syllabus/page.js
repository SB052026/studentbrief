import Link from 'next/link'
import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import { createClient } from '@/lib/supabase/server'

export const metadata = {
  title: 'Syllabus - StudentBrief',
  description: 'Latest Exam Syllabus on StudentBrief.in',
}

function hasSafePdfUrl(value) {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && url.pathname.toLowerCase().endsWith('.pdf')
  } catch {
    return false
  }
}

const cardStyle = {
  background: '#fff',
  border: '1px solid #e2e8f0',
  borderLeft: '3px solid #3730a3',
  borderRadius: '12px',
  padding: '1rem',
  boxShadow: '0 2px 8px rgba(0,0,0,0.06)',
  textAlign: 'center',
}
const actionsStyle = {
  display: 'grid',
  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
  gap: '10px',
  marginTop: '12px',
}
const actionStyle = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  minHeight: '44px',
  borderRadius: '9px',
  padding: '10px 12px',
  color: '#fff',
  fontSize: '.82rem',
  fontWeight: 800,
  textDecoration: 'none',
}

export default async function SyllabusPage() {
  const supabase = await createClient()
  const { data: items } = await supabase
    .from('syllabus')
    .select('id, title, exam_name, description, content, file_url, resource_type')
    .in('resource_type', ['syllabus', 'exam_pattern'])
    .order('created_at', { ascending: false })

  return (
    <div className="page-wrapper">
      <Navbar />
      <main style={{ flex: 1, maxWidth: '900px', margin: '0 auto', width: '100%', padding: '1rem' }}>
        <h1 style={{ fontSize: '1.2rem', fontWeight: 900, color: '#1a3c8f', marginBottom: '1rem', textAlign: 'center' }}>Syllabus</h1>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '0.75rem' }}>
          {items?.map((item) => {
            const hasPdf = hasSafePdfUrl(item.file_url)
            const viewHref = `/api/syllabus/${item.id}/view`
            const downloadHref = `/api/syllabus/${item.id}/download`
            return (
              <article key={item.id} style={cardStyle}>
                <h2 style={{ fontWeight: 800, color: '#1e293b', fontSize: '.95rem', marginBottom: '5px', textAlign: 'center' }}>{item.title}</h2>
                {item.exam_name ? <p style={{ fontSize: '.78rem', color: '#64748b', marginBottom: '8px', textAlign: 'center' }}>{item.exam_name}</p> : null}
                {item.description ? <p style={{ fontSize: '.8rem', color: '#475569', marginBottom: '8px', textAlign: 'center', lineHeight: 1.6 }}>{item.description}</p> : null}
                {item.content ? (
                  <div style={{ background: '#f8fafc', borderRadius: '8px', padding: '.75rem', marginBottom: '8px', fontSize: '.78rem', color: '#374151', lineHeight: 1.7, whiteSpace: 'pre-wrap', maxHeight: '220px', overflowY: 'auto', textAlign: 'center' }}>
                    {item.content}
                  </div>
                ) : null}
                <div style={actionsStyle}>
                  {hasPdf ? (
                    <a href={viewHref} style={{ ...actionStyle, background: '#1a3c8f' }}>View</a>
                  ) : (
                    <span aria-disabled="true" title="PDF not available" style={{ ...actionStyle, background: '#94a3b8', cursor: 'not-allowed' }}>View</span>
                  )}
                  {hasPdf ? (
                    <a href={downloadHref} style={{ ...actionStyle, background: '#15803d' }}>Download</a>
                  ) : (
                    <span aria-disabled="true" title="PDF not available" style={{ ...actionStyle, background: '#94a3b8', cursor: 'not-allowed' }}>Download</span>
                  )}
                </div>
              </article>
            )
          })}
          {(!items || items.length === 0) ? (
            <div style={{ textAlign: 'center', padding: '3rem', color: '#94a3b8' }}>
              <p>No syllabus found</p>
            </div>
          ) : null}
        </div>
      </main>
      <Footer />
    </div>
  )
}
