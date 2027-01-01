import { notFound } from 'next/navigation'
import AssessmentPageShell from '@/components/public/AssessmentPageShell'
import { AssessmentFrame, FlowGrid } from '@/components/public/AssessmentFlow'
import { getPyqExamData } from '@/lib/pyp-navigation'

export default async function PyqExamPage({ params }) {
  const { exam: categorySlug, paper: examSlug } = await params
  const data = await getPyqExamData(categorySlug, examSlug)
  if (!data) notFound()

  const root = `/pyqs/${encodeURIComponent(categorySlug)}/${encodeURIComponent(examSlug)}`
  return (
    <AssessmentPageShell>
      <AssessmentFrame demo={false} title={data.examName} subtitle="Choose how you want to practise previous-year questions." backHref={`/pyqs/${encodeURIComponent(categorySlug)}`} backLabel={data.category.name}>
        <FlowGrid items={[
          { title: 'Year-wise Mock Test', description: 'Choose a year-wise previous-year paper.', href: `${root}/year-wise` },
          { title: 'Subject-wise', description: 'Choose a subject and practise its PYQ questions.', href: `${root}/subject-wise` },
          { title: 'Topic-wise', description: 'Choose a subject and a specific topic.', href: `${root}/topic-wise` },
        ]} />
      </AssessmentFrame>
    </AssessmentPageShell>
  )
}
