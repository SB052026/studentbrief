import Link from 'next/link'
import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import { createClient } from '@/lib/supabase/server'
import { formatDate } from '@/lib/utils'

const sectionStyle = { background: 'white', borderRadius: 16, padding: '1.25rem', marginBottom: '1rem', boxShadow: '0 4px 20px rgba(0,0,0,0.06)' }
const headingStyle = { fontWeight: 800, color: '#1a3c8f', fontSize: '0.98rem', marginBottom: '1rem' }
const tableStyle = { width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem' }
const thStyle = { padding: '9px 12px', background: '#1a3c8f', color: '#fff', textAlign: 'left' }
const tdStyle = { padding: '9px 12px', borderBottom: '1px solid #e2e8f0', color: '#334155' }
function InfoTable({ headers, rows }) {
  return <div style={{ overflowX: 'auto' }}><table style={tableStyle}><thead><tr>{headers.map((h) => <th key={h} style={thStyle}>{h}</th>)}</tr></thead><tbody>{rows.map((row, i) => <tr key={i}>{row.map((v,j) => <td key={j} style={tdStyle}>{v || '—'}</td>)}</tr>)}</tbody></table></div>
}
function safeDate(value) { return value ? formatDate(value) : '—' }

export default async function JobDetailPage({ params }) {
  const { category, id } = await params
  const supabase = await createClient()
  const { data: job } = await supabase.from('jobs').select('*, job_categories(name,slug)').eq('id', id).single()
  if (!job) return <div className="page-wrapper"><Navbar /><main style={{ flex: 1, textAlign: 'center', padding: '5rem 1rem' }}><h2>Update nahi mili</h2><Link href="/jobs-explorer">Wapas Latest Updates pe jao</Link></main><Footer /></div>

  const examSlug = job.exam_slug || ''
  const updateType = ['job', 'result', 'admit_card', 'answer_key'].includes(job.update_type) ? job.update_type : 'job'
  const actionLabel = updateType === 'job' ? 'Apply' : 'View & Download'
  const sectionVisibility = job.section_visibility && typeof job.section_visibility === 'object' ? job.section_visibility : {}
  const showSection = (key) => sectionVisibility[key] !== false
  let applyUrl = null
  try {
    const parsedApplyUrl = new URL(job.apply_link || '')
    if (parsedApplyUrl.protocol === 'https:') applyUrl = parsedApplyUrl.href
  } catch { /* invalid or missing official URL stays disabled */ }
  const categorySlug = job.job_categories?.slug || category
  const [mockMap, pypRows, syllabusRows, patternRows] = await Promise.all([
    supabase.from('mock_test_department_map').select('mock_test_id').eq('job_category_id', job.category_id),
    examSlug ? supabase.from('pyp').select('id,exam_name,year').eq('exam_slug', examSlug).order('year', { ascending: false }).limit(1) : Promise.resolve({ data: [] }),
    examSlug ? supabase.from('syllabus').select('id,title').eq('exam_slug', examSlug).eq('resource_type','syllabus').order('created_at',{ascending:false}).limit(1) : Promise.resolve({ data: [] }),
    examSlug ? supabase.from('syllabus').select('id,title').eq('exam_slug', examSlug).eq('resource_type','exam_pattern').order('created_at',{ascending:false}).limit(1) : Promise.resolve({ data: [] }),
  ])
  const mappedIds = (mockMap.data || []).map((r) => r.mock_test_id)
  let mockRows = { data: [] }
  if (mappedIds.length) {
    let q = supabase.from('mock_tests').select('id,exam_slug').in('id', mappedIds)
    if (examSlug) q = q.eq('exam_slug', examSlug)
    mockRows = await q.limit(1)
  }
  const mockHref = mockRows.data?.[0]?.id ? '/dashboard/mock-test/' + mockRows.data[0].id : '/dashboard/mock-test'
  const pypHref = pypRows.data?.[0]?.id ? '/dashboard/pyp/' + pypRows.data[0].id + '/instructions' : '/dashboard/pyp'
  const syllabusHref = syllabusRows.data?.[0]?.id ? '/syllabus-explorer/' + categorySlug + '/' + syllabusRows.data[0].id : '/syllabus-explorer'
  const patternHref = patternRows.data?.[0]?.id ? '/syllabus-explorer/' + categorySlug + '/' + patternRows.data[0].id : '/syllabus-explorer'
  const dates = job.important_dates?.length ? job.important_dates : [
    ['Published Date', job.published_date], ['Last Date', job.last_date], ['Exam Date', job.exam_date],
    ['Physical Date', job.physical_date], ['Medical Date', job.medical_date],
  ].filter(([, date]) => date).map(([label, date]) => ({ label, date }))
  const ages = job.age_criteria || []
  const fees = job.fee_criteria || []
  const qualifications = job.education_qualifications || []

  return <div className="page-wrapper">
    <Navbar />
    <main className="sb-page-container sb-detail-page" style={{ flex: 1, maxWidth: 1160, margin: '0 auto', width: '100%', padding: '28px 0 48px' }}>
      <div style={{ display: 'flex', gap: 6, fontSize: '0.78rem', marginBottom: 16 }}><Link href="/jobs-explorer">Latest Updates</Link><span>/</span><span>{job.job_categories?.name}</span></div>
      <header style={{ background: '#142b49', borderRadius: 12, padding: '26px 28px', marginBottom: 18, borderBottom: '4px solid #e97836' }}>
        <span style={{ color: '#fff', fontSize: 12 }}>{job.job_categories?.name}{examSlug ? ' · ' + examSlug : ''}</span>
        <h1 style={{ color: '#fff', fontSize: '1.45rem', fontWeight: 900, lineHeight: 1.3, margin: '8px 0' }}>{job.title}</h1>
        {job.total_posts !== null && job.total_posts !== undefined ? <p style={{ color: '#fff', margin: 0 }}>Total Posts: {job.total_posts}</p> : null}
      </header>
      {job.description ? <section style={sectionStyle}><h2 style={headingStyle}>{updateType === 'job' ? 'Job Description' : 'Description'}</h2><p style={{ whiteSpace: 'pre-line', lineHeight: 1.75, color: '#475569' }}>{job.description}</p></section> : null}
      {showSection('important_dates') && dates.length ? <section style={sectionStyle}><h2 style={headingStyle}>Important Dates</h2><InfoTable headers={['Event','Date']} rows={dates.map((r) => [r.label, safeDate(r.date)])} /></section> : null}
      {showSection('application_fee') && fees.length ? <section style={sectionStyle}><h2 style={headingStyle}>Application Fee</h2><InfoTable headers={['Category','Fee']} rows={fees.map((r) => [r.categories?.join('/') || r.category, String(r.fee) === '0' ? 'Free' : '₹' + r.fee])} />{job.fee_note ? <p style={{ whiteSpace: 'pre-line', color: '#475569', marginBottom: 0 }}>{job.fee_note}</p> : null}</section> : null}
      {showSection('age_limit') && (ages.length || job.age_as_on || job.age_note) ? <section style={sectionStyle}><h2 style={headingStyle}>Age Limit</h2>{job.age_as_on ? <p style={{ color: '#334155' }}>Age calculated as on: <strong>{safeDate(job.age_as_on)}</strong></p> : null}{ages.length ? <InfoTable headers={['Post','Minimum Age','Age Range']} rows={ages.map((r) => [r.post_name || r.category, r.min_age, r.age_range || [r.min_age, r.max_age].filter(Boolean).join(' - ')])} /> : null}{job.age_note ? <p style={{ whiteSpace: 'pre-line', color: '#475569', marginBottom: 0 }}>{job.age_note}</p> : null}</section> : null}
      {showSection('educational_qualification') && qualifications.length ? <section style={sectionStyle}><h2 style={headingStyle}>Educational Qualification</h2><InfoTable headers={['Post','Posts','Education / Eligibility']} rows={qualifications.map((r) => [r.post_name, r.posts, <span style={{ whiteSpace: 'pre-line' }}>{r.education}</span>])} /></section> : showSection('educational_qualification') && job.education ? <section style={sectionStyle}><h2 style={headingStyle}>Educational Qualification</h2><p style={{ whiteSpace: 'pre-line' }}>{job.education}</p></section> : null}
      {showSection('mode_of_selection') && (job.mode_of_selection || job.selection_process) ? <section style={sectionStyle}><h2 style={headingStyle}>Mode of Selection</h2><p style={{ whiteSpace: 'pre-line', lineHeight: 1.7 }}>{job.mode_of_selection || job.selection_process}</p></section> : null}
      {showSection('how_to_fill_form') && job.how_to_fill_form ? <section style={sectionStyle}><h2 style={headingStyle}>How to Fill Form</h2><p style={{ whiteSpace: 'pre-line', lineHeight: 1.7 }}>{job.how_to_fill_form}</p></section> : null}
      {showSection('vacancy_details') && job.vacancy_details ? <section style={sectionStyle}><h2 style={headingStyle}>Vacancy Details</h2><p style={{ whiteSpace: 'pre-line', lineHeight: 1.7 }}>{job.vacancy_details}</p></section> : null}
      {showSection('physical_measurements') && job.physical_measurements ? <section style={sectionStyle}><h2 style={headingStyle}>Physical Requirements</h2><p style={{ whiteSpace: 'pre-line', lineHeight: 1.7 }}>{job.physical_measurements}</p></section> : null}
      {showSection('medical_criteria') && job.medical_criteria ? <section style={sectionStyle}><h2 style={headingStyle}>Medical Criteria</h2><p style={{ whiteSpace: 'pre-line', lineHeight: 1.7 }}>{job.medical_criteria}</p></section> : null}
      {showSection('documents') && job.documents ? <section style={sectionStyle}><h2 style={headingStyle}>Required Documents</h2><p style={{ whiteSpace: 'pre-line', lineHeight: 1.7 }}>{job.documents}</p></section> : null}
      <section aria-label="Job resources" style={{ ...sectionStyle, marginTop: 20 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(145px,1fr))', gap: 10 }}>
          <a href={applyUrl || undefined} target="_blank" rel="noopener noreferrer" aria-label={actionLabel} aria-disabled={!applyUrl} style={{ background: applyUrl ? '#e97836' : '#94a3b8', color: '#fff', borderRadius: 10, padding: '12px 10px', textAlign: 'center', textDecoration: 'none', fontWeight: 800, pointerEvents: applyUrl ? 'auto' : 'none' }}>{actionLabel}{updateType === 'job' ? <small style={{ display: 'block', fontWeight: 500, fontSize: 11 }}>on official portal</small> : null}</a>
          <Link href={mockHref} style={actionStyle}>Mock Test</Link>
          <Link href={pypHref} style={actionStyle}>PYQs</Link>
          <Link href={syllabusHref} style={actionStyle}>Syllabus</Link>
          <Link href={patternHref} style={actionStyle}>Exam Pattern</Link>
        </div>
      </section>
    </main>
    <Footer />
  </div>
}
const actionStyle = { background: '#142b49', color: '#fff', borderRadius: 10, padding: '15px 10px', textAlign: 'center', textDecoration: 'none', fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 48 }
