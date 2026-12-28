import { notFound } from 'next/navigation'
import AssessmentPageShell from '@/components/public/AssessmentPageShell'
import { AssessmentFrame, FlowGrid } from '@/components/public/AssessmentFlow'
import { getPyqCategoryData, getPyqCategoryLabel } from '@/lib/pyp-navigation'

function examRouteSlug(value) {
  return String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
}

export default async function PyqCategoryPage({ params }) {
  const { exam: categorySlug } = await params
  const data = await getPyqCategoryData(categorySlug)
  if (!data) notFound()

  const items = data.exams.map((exam) => ({
    title: exam.name,
    description: 'Year-wise papers and subject-wise practice',
    href: `/pyqs/${encodeURIComponent(categorySlug)}/${encodeURIComponent(examRouteSlug(exam.slug))}`,
  }))

  return (
    <AssessmentPageShell>
      <AssessmentFrame demo={false} title={getPyqCategoryLabel(data.category)} subtitle="Select an examination." backHref="/pyqs" backLabel="PYQ Categories">
        {data.error ? <p className="sb-empty-state">Exams could not be loaded. Please try again.</p> : items.length ? <FlowGrid items={items} /> : <p className="sb-empty-state">No PYQ exams are configured for this category yet.</p>}
      </AssessmentFrame>
    </AssessmentPageShell>
  )
}
