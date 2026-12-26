import { notFound } from 'next/navigation'
import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import { createClient } from '@/lib/supabase/server'
import { demoExamCategories, demoSscExams } from '@/lib/public-demo-data'
import { PublicPageFrame } from '@/components/public/PublicCatalog'
import { ResourceList } from '@/components/public/ExplorerShell'
import { formatDate } from '@/lib/utils'

const sectionTitle = { color: '#26075F', fontSize: '1.05rem', fontWeight: 800, margin: '1.25rem 0 0.65rem' }
const groupTitle = { color: '#1a3c8f', fontSize: '0.9rem', fontWeight: 800, margin: '0.9rem 0 0.5rem' }

function normalizeExamText(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

function buildExamAliases(exam, subexam, category, selected) {
  const aliases = [
    `${exam}_${subexam}`,
    `${category.name} ${selected.name}`,
  ]

  if (['primary', 'latest'].includes(subexam)) {
    aliases.push(category.name)
  } else {
    aliases.push(selected.name)
    if (selected.description && !['constable recruitment', 'ldc, jsa and deo', 'grade c and d'].includes(normalizeExamText(selected.description))) {
      aliases.push(selected.description)
    }
  }

  return [...new Set(aliases.map(normalizeExamText).filter(Boolean))]
}

function matchesSelectedExam(item, aliases) {
  const searchableFields = [
    'exam_slug',
    'exam_name',
    'exam_names',
    'title',
    'description',
    'tags',
    'exam',
    'category',
  ]

  const searchableText = searchableFields
    .flatMap((field) => {
      const value = item?.[field]
      if (Array.isArray(value)) return value.map(normalizeExamText)
      if (value && typeof value === 'object') return Object.values(value).map(normalizeExamText)
      return [normalizeExamText(value)]
    })
    .filter(Boolean)
    .join(' ')

  return aliases.some((alias) => searchableText.includes(alias))
}

function buildExamSearchFilter(aliases, textFields) {
  const filters = aliases.flatMap((alias) => {
    const slugAlias = alias.replace(/\\s+/g, '_')
    return [
      `exam_slug.ilike.%${slugAlias}%`,
      ...textFields.map((field) => `${field}.ilike.%${alias}%`),
    ]
  })

  return filters.join(',')
}

async function fetchMatchingRows(supabase, table, selectFields, aliases, textFields) {
  const pageSize = 500
  const rows = []
  const orFilter = buildExamSearchFilter(aliases, textFields)

  for (let from = 0; ; from += pageSize) {
    const { data, error } = await supabase
      .from(table)
      .select(selectFields)
      .or(orFilter)
      .order('created_at', { ascending: false })
      .range(from, from + pageSize - 1)

    if (error) {
      console.error(`[exam-dashboard] Failed to load ${table}:`, error.message)
      return []
    }

    rows.push(...(data || []))
    if (!data || data.length < pageSize) break
  }

  return rows.filter((item) => matchesSelectedExam(item, aliases))
}

export default async function ExamFeaturePage({ params }) {
  const { exam, subexam } = await params
  const category = demoExamCategories.find((item) => item.slug === exam)
  if (!category) notFound()

  const availableExams = exam === 'ssc' ? demoSscExams : [
    { slug: 'primary', name: category.name + ' Recruitment' },
    { slug: 'latest', name: 'Latest Notifications' },
  ]
  const selected = availableExams.find((item) => item.slug === subexam)
  if (!selected) notFound()

  const examSlug = `${exam.replace(/-/g, '_')}_${subexam.replace(/-/g, '_')}`
  const examName = `${category.name} ${selected.name}`
  const examAliases = buildExamAliases(exam, subexam, category, selected)
  const supabase = await createClient()

  const [jobs, results, admitcards, answerkeys, syllabusRows, mockTests, pyqs] = await Promise.all([
    fetchMatchingRows(supabase, 'jobs', 'id,title,exam_slug,description,last_date,created_at', examAliases, ['title', 'description']),
    fetchMatchingRows(supabase, 'results', 'id,title,exam_slug,description,result_date,created_at', examAliases, ['title', 'description']),
    fetchMatchingRows(supabase, 'admitcards', 'id,title,exam_slug,description,exam_date,created_at', examAliases, ['title', 'description']),
    fetchMatchingRows(supabase, 'answerkeys', 'id,title,exam_slug,description,exam_date,created_at', examAliases, ['title', 'description']),
    fetchMatchingRows(supabase, 'syllabus', 'id,title,exam_slug,exam_name,description,file_url,resource_type,created_at', examAliases, ['title', 'exam_name', 'description']),
    fetchMatchingRows(supabase, 'mock_tests', 'id,title,exam_slug,duration_minutes,total_questions,created_at', examAliases, ['title']),
    fetchMatchingRows(supabase, 'pyp', 'id,exam_name,exam_slug,description,year,created_at', examAliases, ['exam_name', 'description']),
  ])

  const syllabus = syllabusRows.filter((item) => item.resource_type === 'syllabus')
  const patterns = syllabusRows.filter((item) => item.resource_type === 'exam_pattern')

  const publicJobs = jobs.map(({ id, title, last_date, created_at }) => ({ id, title, last_date, created_at }))
  const publicResults = results.map(({ id, title, result_date, created_at }) => ({ id, title, result_date, created_at }))
  const publicAdmitcards = admitcards.map(({ id, title, exam_date, created_at }) => ({ id, title, exam_date, created_at }))
  const publicAnswerkeys = answerkeys.map(({ id, title, exam_date, created_at }) => ({ id, title, exam_date, created_at }))
  const publicSyllabus = syllabus.map(({ id, title, description, file_url, created_at }) => ({ id, title, description, file_url, created_at }))
  const publicPatterns = patterns.map(({ id, title, description, file_url, created_at }) => ({ id, title, description, file_url, created_at }))
  const publicMockTests = mockTests.map(({ id, title, duration_minutes, total_questions, created_at }) => ({ id, title, duration_minutes, total_questions, created_at }))
  const publicPyqs = pyqs.map(({ id, exam_name, year, created_at }) => ({ id, exam_name, year, created_at }))

  const hasLatestUpdates = publicJobs.length || publicResults.length || publicAdmitcards.length || publicAnswerkeys.length
  const hasAnyResource = hasLatestUpdates || publicSyllabus.length || publicPatterns.length || publicMockTests.length || publicPyqs.length

  return (
    <div className="page-wrapper">
      <Navbar />
      <PublicPageFrame title={examName} subtitle="Resources for this exam only." backHref={`/exam-categories/${exam}`} backLabel={category.name}>
        {!hasAnyResource ? <div className="sb-empty-state">No resources available for this exam yet.</div> : null}

        {hasLatestUpdates ? (
          <section aria-labelledby="latest-updates-heading">
            <h2 id="latest-updates-heading" style={sectionTitle}>Latest Updates</h2>
            {publicJobs.length > 0 ? <><h3 style={groupTitle}>Latest Vacancy / Jobs</h3><ResourceList items={publicJobs} getHref={(item) => `/jobs-explorer/${item.id}`} getMeta={(item) => item.last_date ? `Last Date: ${formatDate(item.last_date)}` : 'Job Update'} /></> : null}
            {publicResults.length > 0 ? <><h3 style={groupTitle}>Result</h3><ResourceList items={publicResults} getHref={(item) => `/results-explorer/${item.id}`} getMeta={(item) => item.result_date ? `Result Date: ${formatDate(item.result_date)}` : 'Result Update'} /></> : null}
            {publicAdmitcards.length > 0 ? <><h3 style={groupTitle}>Admit Card</h3><ResourceList items={publicAdmitcards} getHref={(item) => `/admitcard-explorer/${item.id}`} getMeta={(item) => item.exam_date ? `Exam Date: ${formatDate(item.exam_date)}` : 'Admit Card Update'} /></> : null}
            {publicAnswerkeys.length > 0 ? <><h3 style={groupTitle}>Answer Key</h3><ResourceList items={publicAnswerkeys} getHref={(item) => `/answerkey-explorer/${item.id}`} getMeta={(item) => item.exam_date ? `Exam Date: ${formatDate(item.exam_date)}` : 'Answer Key Update'} /></> : null}
          </section>
        ) : null}

        {publicSyllabus.length > 0 ? <section><h2 style={sectionTitle}>Syllabus</h2><ResourceList items={publicSyllabus} getHref={(item) => `/syllabus-explorer/${exam}/${item.id}`} getMeta={(item) => item.description || 'Syllabus'} /></section> : null}
        {publicPatterns.length > 0 ? <section><h2 style={sectionTitle}>Exam Pattern</h2><ResourceList items={publicPatterns} getHref={(item) => `/syllabus-explorer/${exam}/${item.id}`} getMeta={(item) => item.description || 'Exam Pattern'} /></section> : null}
        {publicMockTests.length > 0 ? <section><h2 style={sectionTitle}>Mock Test</h2><ResourceList items={publicMockTests} getHref={(item) => `/dashboard/mock-test/${item.id}`} getMeta={(item) => [item.total_questions ? `${item.total_questions} questions` : null, item.duration_minutes ? `${item.duration_minutes} min` : null].filter(Boolean).join(' · ')} /></section> : null}
        {publicPyqs.length > 0 ? <section><h2 style={sectionTitle}>PYQs</h2><ResourceList items={publicPyqs.map((item) => ({ ...item, title: item.exam_name + (item.year ? ` · ${item.year}` : '') }))} getHref={(item) => `/dashboard/pyp/${item.id}/instructions`} getMeta={() => 'Previous Year Paper'} /></section> : null}
      </PublicPageFrame>
      <Footer />
    </div>
  )
}
