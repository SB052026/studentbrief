import Link from 'next/link'
import { notFound } from 'next/navigation'
import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import { createClient } from '@/lib/supabase/server'
import { PublicPageFrame } from '@/components/public/PublicCatalog'
import { ResourceList } from '@/components/public/ExplorerShell'
import { formatDate } from '@/lib/utils'

const actionLinkStyle = {
  display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '48px',
  padding: '12px 16px', border: '1px solid #dbe3ef', borderRadius: '10px',
  background: '#fff', color: '#1a3c8f', fontSize: '.86rem', fontWeight: 800, textDecoration: 'none',
}
const sectionTitle = { color: '#26075F', fontSize: '1.05rem', fontWeight: 800, margin: '1.4rem 0 .65rem' }

function hasSafePdfUrl(value) {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && url.pathname.toLowerCase().endsWith('.pdf')
  } catch {
    return false
  }
}

function SyllabusResourceCards({ items = [], department }) {
  if (!items.length) return <div className="sb-empty-state">No syllabus found</div>
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '12px' }}>
      {items.map((item) => {
        const hasPdf = hasSafePdfUrl(item.file_url)
        return (
          <article key={item.id} style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px', textAlign: 'center', boxShadow: '0 2px 8px rgba(15,23,42,.05)' }}>
            <h2 style={{ color: '#1e293b', fontSize: '.95rem', fontWeight: 800, textAlign: 'center' }}>{item.title}</h2>
            {item.description ? <p style={{ color: '#64748b', fontSize: '.8rem', lineHeight: 1.6, marginTop: '6px', textAlign: 'center' }}>{item.description}</p> : null}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '10px', marginTop: '12px' }}>
              {hasPdf ? (
                <a href={`/api/syllabus/${item.id}/view?department=${encodeURIComponent(department)}`} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '44px', padding: '10px', borderRadius: '9px', background: '#1a3c8f', color: '#fff', fontSize: '.82rem', fontWeight: 800, textDecoration: 'none' }}>View</a>
              ) : (
                <span aria-disabled="true" title="PDF not available" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '44px', padding: '10px', borderRadius: '9px', background: '#94a3b8', color: '#fff', fontSize: '.82rem', fontWeight: 800 }}>View</span>
              )}
              {hasPdf ? (
                <a href={`/api/syllabus/${item.id}/download`} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '44px', padding: '10px', borderRadius: '9px', background: '#15803d', color: '#fff', fontSize: '.82rem', fontWeight: 800, textDecoration: 'none' }}>Download</a>
              ) : (
                <span aria-disabled="true" title="PDF not available" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '44px', padding: '10px', borderRadius: '9px', background: '#94a3b8', color: '#fff', fontSize: '.82rem', fontWeight: 800 }}>Download</span>
              )}
            </div>
          </article>
        )
      })}
    </div>
  )
}

async function getMappedIds(supabase, table, resourceColumn, departmentId) {
  const { data, error } = await supabase.from(table).select(resourceColumn).eq('job_category_id', departmentId)
  if (error) { console.error(`[department-dashboard] ${table} lookup failed:`, error.message); return [] }
  return [...new Set((data || []).map((row) => row[resourceColumn]).filter(Boolean))]
}

async function getResourceRows(supabase, table, select, ids, filterColumn = 'id') {
  if (!ids.length) return []
  const { data, error } = await supabase.from(table).select(select).in(filterColumn, ids).order('created_at', { ascending: false })
  if (error) { console.error(`[department-dashboard] ${table} lookup failed:`, error.message); return [] }
  return data || []
}

export default async function ExamCategoryPage({ params, searchParams }) {
  const { exam } = await params
  const query = await searchParams
  const resource = query?.resource || ''
  const supabase = await createClient()
  const { data: category, error: categoryError } = await supabase.from('job_categories')
    .select('id, name, slug, full_name, short_name, exam_info')
    .eq('slug', exam).maybeSingle()

  if (categoryError || !category) notFound()
  const departmentName = `${category.full_name || category.name}${category.short_name ? ` (${category.short_name})` : ''}`

  if (['mock-test', 'pyq', 'syllabus', 'exam-pattern'].includes(resource)) {
    let rows = [], title = '', getHref = () => '#', getMeta = () => ''
    if (resource === 'mock-test') {
      title = 'Mock Test'
      const ids = await getMappedIds(supabase, 'mock_test_department_map', 'mock_test_id', category.id)
      rows = (await getResourceRows(supabase, 'mock_tests', 'id, title, duration_minutes, total_questions, test_type, created_at', ids))
        .filter((item) => item.test_type === 'category')
      getHref = (item) => `/dashboard/mock-test/${item.id}`
      getMeta = (item) => [item.total_questions ? `${item.total_questions} questions` : null, item.duration_minutes ? `${item.duration_minutes} min` : null].filter(Boolean).join(' · ')
    } else if (resource === 'pyq') {
      title = 'Previous Year Questions'
      const ids = await getMappedIds(supabase, 'pyp_department_map', 'pyp_id', category.id)
      rows = await getResourceRows(supabase, 'pyp', 'id, exam_name, year, created_at', ids)
      rows = rows.map((item) => ({ ...item, title: `${item.exam_name}${item.year ? ` · ${item.year}` : ''}` }))
      getHref = (item) => `/dashboard/pyp/${item.id}/instructions`
      getMeta = () => 'Previous Year Paper'
    } else {
      title = resource === 'syllabus' ? 'Syllabus' : 'Exam Pattern'
      const ids = await getMappedIds(supabase, 'syllabus_department_map', 'syllabus_id', category.id)
      rows = await getResourceRows(supabase, 'syllabus', 'id, title, description, file_url, resource_type, created_at', ids)
      rows = rows.filter((item) => item.resource_type === (resource === 'syllabus' ? 'syllabus' : 'exam_pattern'))
      getHref = (item) => `/syllabus/${item.id}`
      getMeta = (item) => item.description || title
    }

    return (
      <div className="page-wrapper">
        <Navbar />
        <PublicPageFrame title={`${departmentName} · ${title}`} subtitle="Only resources assigned to this department are shown." backHref={`/exam-categories/${encodeURIComponent(exam)}`} backLabel={departmentName}>
          {resource === 'syllabus' || resource === 'exam-pattern'
            ? <SyllabusResourceCards items={rows} department={exam} />
            : <ResourceList items={rows} getHref={getHref} getMeta={getMeta} emptyLabel={`Is department ke liye abhi ${title.toLowerCase()} available nahi hai.`} />}
        </PublicPageFrame>
        <Footer />
      </div>
    )
  }

  const [{ data: jobs }, { data: resultMaps }, { data: admitcardMaps }, { data: answerkeyMaps }] = await Promise.all([
    supabase.from('jobs').select('id, title, last_date, created_at').eq('category_id', category.id).order('created_at', { ascending: false }),
    supabase.from('result_category_exam_category_map').select('result_category_id').eq('job_category_id', category.id),
    supabase.from('admitcard_category_exam_category_map').select('admitcard_category_id').eq('job_category_id', category.id),
    supabase.from('answerkey_category_exam_category_map').select('answerkey_category_id').eq('job_category_id', category.id),
  ])
  const [results, admitcards, answerkeys] = await Promise.all([
    getResourceRows(supabase, 'results', 'id, title, result_date, created_at', [...new Set((resultMaps || []).map((row) => row.result_category_id))], 'category_id'),
    getResourceRows(supabase, 'admitcards', 'id, title, exam_date, created_at', [...new Set((admitcardMaps || []).map((row) => row.admitcard_category_id))], 'category_id'),
    getResourceRows(supabase, 'answerkeys', 'id, title, exam_date, created_at', [...new Set((answerkeyMaps || []).map((row) => row.answerkey_category_id))], 'category_id'),
  ])
  const latestUpdates = [
    ...(jobs || []).map((item) => ({ ...item, id: `job-${item.id}`, href: `/jobs-explorer/${item.id}`, sortDate: item.created_at, meta: item.last_date ? `Vacancy · Last Date: ${formatDate(item.last_date)}` : 'Latest Vacancy' })),
    ...results.map((item) => ({ ...item, id: `result-${item.id}`, href: `/results-explorer/${item.id}`, sortDate: item.created_at, meta: item.result_date ? `Result · ${formatDate(item.result_date)}` : 'Result Update' })),
    ...admitcards.map((item) => ({ ...item, id: `admitcard-${item.id}`, href: `/admitcard-explorer/${item.id}`, sortDate: item.created_at, meta: item.exam_date ? `Admit Card · Exam Date: ${formatDate(item.exam_date)}` : 'Admit Card Update' })),
    ...answerkeys.map((item) => ({ ...item, id: `answerkey-${item.id}`, href: `/answerkey-explorer/${item.id}`, sortDate: item.created_at, meta: item.exam_date ? `Answer Key · Exam Date: ${formatDate(item.exam_date)}` : 'Answer Key Update' })),
  ].sort((a, b) => new Date(b.sortDate || 0).getTime() - new Date(a.sortDate || 0).getTime())

  return (
    <div className="page-wrapper">
      <Navbar />
      <PublicPageFrame title={departmentName} backHref="/exam-categories" backLabel="Exam Categories">
        <section aria-labelledby="department-exam-information" style={{ padding: '14px 16px', border: '1px solid #dbe3ef', borderRadius: '12px', background: '#fff', marginBottom: '18px' }}>
          <h2 id="department-exam-information" style={{ color: '#26075F', fontSize: '.98rem', fontWeight: 800, marginBottom: '5px' }}>Exam Information</h2>
          <p style={{ color: '#475569', fontSize: '.88rem', lineHeight: 1.65 }}>{category.exam_info || 'Department updates and preparation resources.'}</p>
        </section>
        <section aria-labelledby="department-latest-updates" style={{ padding: '14px 16px', border: '1px solid #dbe3ef', borderRadius: '12px', background: '#fff', marginBottom: '18px' }}>
          <h2 id="department-latest-updates" style={{ ...sectionTitle, margin: '0 0 .75rem' }}>Latest Updates</h2>
          <ResourceList items={latestUpdates} getHref={(item) => item.href} getMeta={(item) => item.meta} emptyLabel="Is department ke liye abhi koi latest update nahi hai." />
        </section>
        <section aria-labelledby="department-actions" style={{ padding: '14px 16px', border: '1px solid #dbe3ef', borderRadius: '12px', background: '#fff' }}>
          <h2 id="department-actions" style={{ ...sectionTitle, margin: '0 0 .75rem' }}>Action</h2>
          <nav aria-label="Department resources" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '10px' }}>
            <Link href={`/exam-categories/${encodeURIComponent(exam)}?resource=mock-test`} style={actionLinkStyle}>Mock Test</Link>
            <Link href={`/exam-categories/${encodeURIComponent(exam)}?resource=pyq`} style={actionLinkStyle}>PYQ</Link>
            <Link href={`/exam-categories/${encodeURIComponent(exam)}?resource=syllabus`} style={actionLinkStyle}>Syllabus</Link>
            <Link href={`/exam-categories/${encodeURIComponent(exam)}?resource=exam-pattern`} style={actionLinkStyle}>Exam Pattern</Link>
          </nav>
        </section>
      </PublicPageFrame>
      <Footer />
    </div>
  )
}
