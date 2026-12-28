import { notFound } from 'next/navigation'
import AssessmentPageShell from '@/components/public/AssessmentPageShell'
import { AssessmentFrame, FlowGrid } from '@/components/public/AssessmentFlow'
import { getPyqCategoryData, getPyqExamKey, getPyqExamLabel } from '@/lib/pyp-navigation'

export default async function PyqCategoryPage({ params }) {
  const { exam: categorySlug } = await params
  const data = await getPyqCategoryData(categorySlug)
  if (!data) notFound()

  const groups = new Map()
  for (const paper of data.papers) {
    const slug = getPyqExamKey(paper)
    if (!slug) continue
    if (!groups.has(slug)) groups.set(slug, [])
    groups.get(slug).push(paper)
  }

  const items = [...groups.entries()]
    .map(([slug, papers]) => ({
      title: getPyqExamLabel(papers),
      description: `${papers.length} previous-year ${papers.length === 1 ? 'paper' : 'papers'}`,
      href: `/pyqs/${encodeURIComponent(categorySlug)}/${encodeURIComponent(slug)}`,
    }))
    .sort((a, b) => a.title.localeCompare(b.title))

  const categoryName = data.category.full_name || data.category.name
  return (
    <AssessmentPageShell>
      <AssessmentFrame title={categoryName} subtitle="Select an examination." backHref="/pyqs" backLabel="PYQ Categories">
        {data.error ? <p className="sb-empty-state">Exams could not be loaded. Please try again.</p> : items.length ? <FlowGrid items={items} /> : <p className="sb-empty-state">No PYQ exams are mapped to this category yet.</p>}
      </AssessmentFrame>
    </AssessmentPageShell>
  )
}
