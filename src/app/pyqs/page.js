import Link from 'next/link'
import AssessmentPageShell from '@/components/public/AssessmentPageShell'
import { AssessmentFrame, FlowGrid } from '@/components/public/AssessmentFlow'
import { getPyqCategories } from '@/lib/pyp-navigation'

export const metadata = {
  title: 'Previous Year Questions | StudentBrief',
  description: 'Browse previous-year papers by exam category and examination.',
}

export default async function PyqsPage() {
  const { categories, error } = await getPyqCategories()
  const items = categories.map((category) => ({
    title: category.full_name || category.name,
    description: category.short_name || 'Browse available previous-year exams',
    href: `/pyqs/${encodeURIComponent(category.slug)}`,
  }))

  return (
    <AssessmentPageShell>
      <AssessmentFrame title="Previous Year Questions" subtitle="Select an exam category to browse its previous-year papers." backHref="/" backLabel="Home">
        {error ? <p className="sb-empty-state">PYQ categories could not be loaded. Please try again.</p> : items.length ? <FlowGrid items={items} /> : <p className="sb-empty-state">No PYQ categories are available yet.</p>}
      </AssessmentFrame>
    </AssessmentPageShell>
  )
}
