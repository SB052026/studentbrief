import Link from 'next/link'
import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import { createClient } from '@/lib/supabase/server'
import { formatDate } from '@/lib/utils'

export const dynamic = 'force-dynamic'

const updateTypeLabels = {
  job: 'Job',
  admit_card: 'Admit Card',
  result: 'Result',
  answer_key: 'Answer Key',
}

function DetailGrid({ columns, headers, rows }) {
  if (!rows.length) return null

  const gridStyle = { gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }
  return (
    <div className="sb-detail-grid">
      <div className="sb-detail-grid-head" style={gridStyle}>
        {headers.map((header) => <span key={header}>{header}</span>)}
      </div>
      {rows.map((row, index) => (
        <div className="sb-detail-grid-row" style={gridStyle} key={index}>
          {row.map((value, cellIndex) => <span key={cellIndex} data-label={headers[cellIndex]}>{value || '—'}</span>)}
        </div>
      ))}
    </div>
  )
}

function DetailSection({ title, children }) {
  return (
    <section className="sb-detail-section">
      <h2>{title}</h2>
      {children}
    </section>
  )
}

export default async function JobsExplorerDetailPage({ params }) {
  const { id } = await params
  const supabase = await createClient()
  const { data: job, error } = await supabase
    .from('jobs')
    .select('id, title, update_type, category_id, created_at, published_date, last_date, exam_date, physical_date, medical_date, description, total_posts, apply_link, important_dates, fee_criteria, fee_note, age_as_on, age_criteria, age_note, education_qualifications, education, mode_of_selection, selection_process, how_to_fill_form, documents, vacancy_details, physical_measurements, medical_criteria, section_visibility, job_categories(name, slug)')
    .eq('id', id)
    .maybeSingle()

  if (error || !job) {
    return (
      <div className="page-wrapper">
        <Navbar />
        <main className="sb-page-container">
          <h1>Update not found</h1>
          <Link href="/jobs-explorer">Back to Latest Updates</Link>
        </main>
        <Footer />
      </div>
    )
  }

  const type = updateTypeLabels[job.update_type] ? job.update_type : 'job'
  const visible = (key) => job.section_visibility?.[key] !== false
  const importantDates = Array.isArray(job.important_dates) && job.important_dates.length
    ? job.important_dates
    : [
        ['Published Date', job.published_date],
        ['Last Date', job.last_date],
        ['Exam Date', job.exam_date],
        ['Physical Date', job.physical_date],
        ['Medical Date', job.medical_date],
      ].filter(([, value]) => value).map(([label, date]) => ({ label, date }))
  const fees = Array.isArray(job.fee_criteria) ? job.fee_criteria : []
  const ages = Array.isArray(job.age_criteria) ? job.age_criteria : []
  const qualifications = Array.isArray(job.education_qualifications) && job.education_qualifications.length
    ? job.education_qualifications
    : (job.education ? [{ post_name: 'Qualification', posts: '', education: job.education }] : [])

  const dateRows = importantDates.map((row) => [row.label || 'Date', formatDate(row.date)])
  const feeRows = fees.map((row) => [
    Array.isArray(row.categories) ? row.categories.join(', ') : (row.category || 'All Categories'),
    row.fee === '0' || row.fee === 0 ? 'Free' : (row.fee ? `₹${row.fee}` : '—'),
  ])
  const ageRows = ages.map((row) => [
    row.post_name || row.category || 'All Posts',
    row.min_age || '—',
    row.age_range || (row.max_age ? [row.min_age, row.max_age].filter(Boolean).join('–') + ' years' : '—'),
  ])
  const qualificationRows = qualifications.map((row) => [
    row.post_name || 'Qualification',
    row.posts === '' || row.posts == null ? '—' : String(row.posts),
    row.education || '—',
  ])

  return (
    <div className="page-wrapper">
      <Navbar />
      <main className="sb-page-container sb-update-detail">
        <nav aria-label="Breadcrumb" className="sb-detail-breadcrumb">
          <Link href={type === 'job' ? '/jobs-explorer' : type === 'admit_card' ? '/admitcard-explorer' : type === 'result' ? '/results-explorer' : '/answerkey-explorer'}>
            {updateTypeLabels[type]}s
          </Link>
          <span aria-hidden="true">/</span>
          <span>{job.title}</span>
        </nav>

        <header className="sb-detail-hero">
          <span className="sb-detail-type">{updateTypeLabels[type]} · {job.job_categories?.name || 'Latest Update'}</span>
          <h1>{job.title}</h1>
          {job.total_posts != null ? <p>Total Posts: {job.total_posts.toLocaleString('en-IN')}</p> : null}
        </header>

        {job.description ? <DetailSection title="Description"><p>{job.description}</p></DetailSection> : null}

        {visible('important_dates') && dateRows.length > 0 ? (
          <DetailSection title="Important Dates">
            <DetailGrid columns={2} headers={['Date / Event', 'Date']} rows={dateRows} />
          </DetailSection>
        ) : null}

        {visible('application_fee') && feeRows.length > 0 ? (
          <DetailSection title="Application Fee">
            <DetailGrid columns={2} headers={['Category', 'Fee']} rows={feeRows} />
            {job.fee_note ? <p className="sb-detail-note">{job.fee_note}</p> : null}
          </DetailSection>
        ) : null}

        {visible('age_limit') && ageRows.length > 0 ? (
          <DetailSection title="Age Limit">
            <DetailGrid columns={3} headers={['Post / Category', 'Minimum Age', 'Age Range']} rows={ageRows} />
            {job.age_as_on ? <p className="sb-detail-note">Age calculated as on: {formatDate(job.age_as_on)}</p> : null}
            {job.age_note ? <p className="sb-detail-note">{job.age_note}</p> : null}
          </DetailSection>
        ) : null}

        {visible('educational_qualification') && qualificationRows.length > 0 ? (
          <DetailSection title="Educational Qualification">
            <DetailGrid columns={3} headers={['Post', 'Number of Posts', 'Education / Eligibility']} rows={qualificationRows} />
          </DetailSection>
        ) : null}

        {visible('mode_of_selection') && (job.mode_of_selection || job.selection_process) ? (
          <DetailSection title="Mode of Selection"><p>{job.mode_of_selection || job.selection_process}</p></DetailSection>
        ) : null}
        {visible('how_to_fill_form') && job.how_to_fill_form ? (
          <DetailSection title="How to Fill Form"><p>{job.how_to_fill_form}</p></DetailSection>
        ) : null}
        {visible('documents') && job.documents ? (
          <DetailSection title="Required Documents"><p>{job.documents}</p></DetailSection>
        ) : null}
        {visible('vacancy_details') && job.vacancy_details ? (
          <DetailSection title="Vacancy Details"><p>{job.vacancy_details}</p></DetailSection>
        ) : null}
        {visible('physical_measurements') && job.physical_measurements ? (
          <DetailSection title="Physical Requirements"><p>{job.physical_measurements}</p></DetailSection>
        ) : null}
        {visible('medical_criteria') && job.medical_criteria ? (
          <DetailSection title="Medical Criteria"><p>{job.medical_criteria}</p></DetailSection>
        ) : null}

        {job.apply_link ? (
          <a className="sb-detail-official-link" href={job.apply_link} target="_blank" rel="noopener noreferrer">
            {type === 'job' ? 'Apply on Official Website' : 'View Official Update'}
          </a>
        ) : null}
      </main>
      <Footer />
      <style>{`
        .sb-update-detail { max-width: 900px; }
        .sb-detail-breadcrumb { display:flex; flex-wrap:wrap; gap:8px; margin-bottom:16px; color:#64748b; font-size:.78rem; overflow-wrap:anywhere; }
        .sb-detail-breadcrumb a { color:#1a3c8f; text-decoration:none; font-weight:700; }
        .sb-detail-hero { background:linear-gradient(135deg,#1a3c8f,#2952c4); border-radius:16px; padding:1.25rem; margin-bottom:1rem; color:white; }
        .sb-detail-type { display:inline-block; background:rgba(255,255,255,.18); border-radius:999px; padding:4px 10px; font-size:.72rem; font-weight:700; }
        .sb-detail-hero h1 { font-size:clamp(1.1rem,3vw,1.5rem); line-height:1.35; font-weight:900; margin:10px 0 0; overflow-wrap:anywhere; }
        .sb-detail-hero p { margin:8px 0 0; font-size:.82rem; font-weight:700; color:#dbeafe; }
        .sb-detail-section { background:white; border-radius:12px; padding:1rem; margin-bottom:.75rem; box-shadow:0 2px 8px rgba(0,0,0,.06); min-width:0; }
        .sb-detail-section h2 { color:#1a3c8f; font-size:.95rem; font-weight:800; margin:0 0 10px; }
        .sb-detail-section > p { color:#475569; font-size:.84rem; line-height:1.65; white-space:pre-line; overflow-wrap:anywhere; margin:0; }
        .sb-detail-grid { border:1px solid #e2e8f0; border-radius:9px; overflow:hidden; min-width:0; }
        .sb-detail-grid-head,.sb-detail-grid-row { display:grid; }
        .sb-detail-grid-head { background:#1a3c8f; color:white; font-size:.76rem; font-weight:800; }
        .sb-detail-grid-head span,.sb-detail-grid-row span { min-width:0; padding:9px 10px; overflow-wrap:anywhere; }
        .sb-detail-grid-row { color:#374151; font-size:.8rem; border-top:1px solid #e2e8f0; }
        .sb-detail-grid-row:nth-child(odd) { background:#f8fafc; }
        .sb-detail-note { margin:10px 0 0; color:#64748b; font-size:.78rem; line-height:1.5; white-space:pre-line; overflow-wrap:anywhere; }
        .sb-detail-official-link { display:block; text-align:center; background:linear-gradient(135deg,#f97316,#fb923c); color:white; padding:14px; border-radius:12px; font-weight:800; font-size:.92rem; text-decoration:none; margin:1rem 0; box-shadow:0 8px 25px rgba(249,115,22,.25); }
        @media(max-width:640px) {
          .sb-detail-section { padding:.85rem; }
          .sb-detail-grid-head,.sb-detail-grid-row { grid-template-columns:minmax(0,1fr)!important; }
          .sb-detail-grid-head { display:none; }
          .sb-detail-grid-row span { padding:7px 9px; }
          .sb-detail-grid-row span::before { content:attr(data-label) ': '; display:inline-block; font-weight:800; color:#64748b; margin-right:6px; }
        }
      `}</style>
    </div>
  )
}
