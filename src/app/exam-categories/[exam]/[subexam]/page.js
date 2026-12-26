import { notFound } from 'next/navigation'
import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import { createClient } from '@/lib/supabase/server'
import { PublicPageFrame } from '@/components/public/PublicCatalog'
import { ResourceList } from '@/components/public/ExplorerShell'
import { formatDate } from '@/lib/utils'

const sectionTitle = { color: '#26075F', fontSize: '1.05rem', fontWeight: 800, margin: '1.25rem 0 0.65rem' }
const groupTitle = { color: '#1a3c8f', fontSize: '0.9rem', fontWeight: 800, margin: '0.9rem 0 0.5rem' }

function PlainResourceList({ items, getMeta }) {
  return <ul style={{ margin: 0, padding: '0 0 0 1.2rem', display: 'grid', gap: '0.65rem', color: '#1e293b' }}>
    {items.map((item) => <li key={item.id}>
      <strong>{item.title}</strong>
      {getMeta?.(item) ? <div style={{ color: '#64748b', fontSize: '.78rem', marginTop: '2px' }}>{getMeta(item)}</div> : null}
    </li>)}
  </ul>
}

export default async function ExamFeaturePage({ params }) {
  const { exam, subexam } = await params
  const supabase = await createClient()

  const { data: category, error: categoryError } = await supabase
    .from('job_categories')
    .select('id,name,slug')
    .eq('slug', exam)
    .maybeSingle()

  if (categoryError) console.error('Exam category lookup failed:', categoryError.message)
  if (!category) notFound()

  const { data: selected, error: examError } = await supabase
    .from('exam_catalog')
    .select('id,name,slug')
    .eq('category_id', category.id)
    .eq('slug', subexam)
    .eq('is_active', true)
    .maybeSingle()

  if (examError) console.error('Selected exam lookup failed:', examError.message)
  if (!selected) notFound()

  const examSlug = selected.slug
  const departmentSlug = category.slug.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
  const syllabusExamSlug = `${departmentSlug}__${examSlug}`

  const [
    jobsResult, resultsResult, admitcardsResult, answerkeysResult,
    syllabusResult, patternResult, mockResult, pypResult, syllabusJobResult,
  ] = await Promise.all([
    supabase.from('jobs').select('id,title,last_date,created_at').eq('exam_slug', examSlug).order('created_at', { ascending: false }),
    supabase.from('results').select('id,title,result_date,created_at').eq('exam_slug', examSlug).order('created_at', { ascending: false }),
    supabase.from('admitcards').select('id,title,exam_date,created_at').eq('exam_slug', examSlug).order('created_at', { ascending: false }),
    supabase.from('answerkeys').select('id,title,exam_date,created_at').eq('exam_slug', examSlug).order('created_at', { ascending: false }),
    supabase.from('syllabus').select('id,title,description,file_url,created_at').eq('exam_slug', syllabusExamSlug).eq('resource_type', 'syllabus').order('created_at', { ascending: false }),
    supabase.from('syllabus').select('id,title,description,file_url,created_at').eq('exam_slug', syllabusExamSlug).eq('resource_type', 'exam_pattern').order('created_at', { ascending: false }),
    supabase.from('mock_tests').select('id,title,duration_minutes,total_questions,created_at').eq('exam_slug', examSlug).order('created_at', { ascending: false }),
    supabase.from('pyp').select('id,exam_name,year,created_at').eq('exam_slug', examSlug).order('created_at', { ascending: false }),
    supabase.from('jobs').select('id').eq('exam_slug', examSlug).limit(1).maybeSingle(),
  ])

  const jobs = jobsResult.data || []
  const results = resultsResult.data || []
  const admitcards = admitcardsResult.data || []
  const answerkeys = answerkeysResult.data || []
  const syllabus = syllabusResult.data || []
  const patterns = patternResult.data || []
  const mockTests = mockResult.data || []
  const pyqs = pypResult.data || []
  const syllabusJobId = syllabusJobResult.data?.id || null
  const hasLatestUpdates = jobs.length || results.length || admitcards.length || answerkeys.length
  const hasAnyResource = hasLatestUpdates || syllabus.length || patterns.length || mockTests.length || pyqs.length

  return (
    <div className="page-wrapper">
      <Navbar />
      <PublicPageFrame title={selected.name} subtitle={`Resources for ${selected.name} only.`} backHref={`/exam-categories/${encodeURIComponent(category.slug)}`} backLabel={category.name}>
        {!hasAnyResource ? <div className="sb-empty-state">No resources available for this exam yet.</div> : null}

        {hasLatestUpdates ? (
          <section aria-labelledby="latest-updates-heading">
            <h2 id="latest-updates-heading" style={sectionTitle}>Latest Updates</h2>
            {jobs.length > 0 ? <><h3 style={groupTitle}>Latest Vacancy / Jobs</h3><ResourceList items={jobs} getHref={(item) => `/jobs-explorer/${item.id}?exam=${examSlug}`} getMeta={(item) => item.last_date ? `Last Date: ${formatDate(item.last_date)}` : 'Job Update'} /></> : null}
            {results.length > 0 ? <><h3 style={groupTitle}>Result</h3><ResourceList items={results} getHref={(item) => `/results-explorer/${item.id}?exam=${examSlug}`} getMeta={(item) => item.result_date ? `Result Date: ${formatDate(item.result_date)}` : 'Result Update'} /></> : null}
            {admitcards.length > 0 ? <><h3 style={groupTitle}>Admit Card</h3><ResourceList items={admitcards} getHref={(item) => `/admitcard-explorer/${item.id}?exam=${examSlug}`} getMeta={(item) => item.exam_date ? `Exam Date: ${formatDate(item.exam_date)}` : 'Admit Card Update'} /></> : null}
            {answerkeys.length > 0 ? <><h3 style={groupTitle}>Answer Key</h3><ResourceList items={answerkeys} getHref={(item) => `/answerkey-explorer/${item.id}?exam=${examSlug}`} getMeta={(item) => item.exam_date ? `Exam Date: ${formatDate(item.exam_date)}` : 'Answer Key Update'} /></> : null}
          </section>
        ) : null}

        {syllabus.length > 0 ? <section><h2 style={sectionTitle}>Syllabus</h2>{syllabusJobId ? <ResourceList items={syllabus} getHref={() => `/syllabus-explorer/${encodeURIComponent(category.slug)}/${syllabusJobId}`} getMeta={(item) => item.description || 'Syllabus'} /> : <PlainResourceList items={syllabus} getMeta={(item) => item.description || 'Syllabus'} />}</section> : null}
        {patterns.length > 0 ? <section><h2 style={sectionTitle}>Exam Pattern</h2>{syllabusJobId ? <ResourceList items={patterns} getHref={() => `/syllabus-explorer/${encodeURIComponent(category.slug)}/${syllabusJobId}`} getMeta={(item) => item.description || 'Exam Pattern'} /> : <PlainResourceList items={patterns} getMeta={(item) => item.description || 'Exam Pattern'} />}</section> : null}
        {mockTests.length > 0 ? <section><h2 style={sectionTitle}>Mock Test</h2><ResourceList items={mockTests} getHref={(item) => `/dashboard/mock-test/${item.id}?exam=${examSlug}`} getMeta={(item) => [item.total_questions ? `${item.total_questions} questions` : null, item.duration_minutes ? `${item.duration_minutes} min` : null].filter(Boolean).join(' · ')} /></section> : null}
        {pyqs.length > 0 ? <section><h2 style={sectionTitle}>PYQs</h2><ResourceList items={pyqs.map((item) => ({ ...item, title: item.exam_name + (item.year ? ` · ${item.year}` : '') }))} getHref={(item) => `/dashboard/pyp/${item.id}/instructions?exam=${examSlug}`} getMeta={() => 'Previous Year Paper'} /></section> : null}
      </PublicPageFrame>
      <Footer />
    </div>
  )
}
