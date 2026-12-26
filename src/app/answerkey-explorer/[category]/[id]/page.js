import Link from 'next/link'
import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import { createClient } from '@/lib/supabase/server'
import { formatDate } from '@/lib/utils'

export default async function AnswerKeyDetailPage({ params }) {
  const { category, id } = await params
  const supabase = await createClient()
  const { data: item } = await supabase.from('answerkeys').select('*, answerkey_categories(name, slug)').eq('id', id).single()

  if (!item) {
    return <div className="page-wrapper"><Navbar /><main className="sb-page-container"><h1>Answer key nahi mili</h1><Link href={`/answerkey-explorer/${category}`}>← Back to Answer Keys</Link></main><Footer /></div>
  }

  const sectionStyle = { background: 'white', borderRadius: '12px', padding: '1rem', marginBottom: '0.75rem', boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }
  const labelStyle = { color: '#64748b', fontSize: '0.75rem', marginBottom: '4px' }
  const valueStyle = { color: '#1e293b', fontWeight: 700, fontSize: '0.9rem' }

  return (
    <div className="page-wrapper">
      <Navbar />
      <main className="sb-page-container sb-detail-page">
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.75rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
          <Link href="/answerkey-explorer" style={{ color: '#1a3c8f', textDecoration: 'none' }}>Answer Keys</Link>
          <span style={{ color: '#94a3b8' }}>→</span>
          <Link href={`/answerkey-explorer/${category}`} style={{ color: '#1a3c8f', textDecoration: 'none' }}>{item.answerkey_categories?.name}</Link>
          <span style={{ color: '#94a3b8' }}>→</span>
          <span style={{ color: '#64748b' }}>{item.title}</span>
        </div>

        <div className="sb-detail-hero" style={{ background: '#142b49', borderRadius: '16px', padding: '1.25rem', marginBottom: '1rem', borderBottom: '4px solid #e97836' }}>
          <span style={{ background: 'rgba(255,255,255,0.2)', color: 'white', padding: '2px 10px', borderRadius: '9999px', fontSize: '0.7rem', fontWeight: 700 }}>ANSWER KEY UPDATE</span>
          <h1 style={{ fontSize: '1.25rem', fontWeight: 900, color: 'white', marginTop: '8px' }}>{item.title}</h1>
          {item.title.startsWith('[DEMO]') && <p style={{ color: '#ffcf9f', fontSize: '0.72rem', fontWeight: 800, marginTop: '8px' }}>DEMO DATA ONLY · NOT AN OFFICIAL NOTICE</p>}
        </div>

        <div className="sb-detail-grid"><div className="sb-detail-main">
          <div style={sectionStyle}>
            <h3 style={{ fontWeight: 800, color: '#1a3c8f', fontSize: '0.9rem', marginBottom: '0.75rem' }}>📅 Important Dates</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '0.75rem' }}>
              <div><p style={labelStyle}>Exam Date</p><p style={valueStyle}>{formatDate(item.exam_date)}</p></div>
            </div>
          </div>

          <div style={sectionStyle}>
            <h3 style={{ fontWeight: 800, color: '#1a3c8f', fontSize: '0.9rem', marginBottom: '0.75rem' }}>📋 Answer Key Information</h3>
            <p style={{ color: '#475569', fontSize: '0.84rem', lineHeight: 1.7, whiteSpace: 'pre-line' }}>{item.description || 'No additional information provided.'}</p>
          </div>
        </div>
        <aside className="sb-detail-aside"><div className="sb-action-panel">
          <h2>Important Links</h2>
          {item.answer_key_link
            ? <a className="sb-primary-action" href={item.answer_key_link} target="_blank" rel="noopener noreferrer">Download Answer Key <span>→</span></a>
            : <p className="sb-no-action">Download link is not available for this sample entry.</p>}
          <div className="sb-howto-panel"><h3>Before you proceed</h3><p>Check the official notice and objection deadline before submitting any challenge.</p></div>
        </div></aside></div>
      </main>
      <Footer />
    </div>
  )
}
