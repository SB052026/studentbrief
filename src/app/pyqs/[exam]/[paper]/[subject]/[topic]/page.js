import { notFound } from 'next/navigation'
import AssessmentPageShell from '@/components/public/AssessmentPageShell'
import { AssessmentFrame, FlowGrid } from '@/components/public/AssessmentFlow'
import { getPyqExamData, getPyqPapersForSubject, getPyqInstructionHref } from '@/lib/pyp-navigation'

export default async function PyqSubjectTestsPage({ params }) {
  const { exam: categorySlug, paper: examSlug, subject: mode, topic: subjectName } = await params
  if (mode !== 'subject-wise' || !subjectName) notFound()

  const data = await getPyqExamData(categorySlug, examSlug)
  if (!data) notFound()

  const papers = await getPyqPapersForSubject(data.papers, subjectName)
  const root = `/pyqs/${encodeURIComponent(categorySlug)}/${encodeURIComponent(examSlug)}/subject-wise/${encodeURIComponent(subjectName)}`
  const items = papers.map((paper) => ({
    title: paper.year ? String(paper.year) : paper.exam_name,
    description: [paper.exam_name, paper.duration_minutes ? `${paper.duration_minutes} minutes` : null].filter(Boolean).join(' · '),
    href: getPyqInstructionHref(paper, { subject: subjectName, backHref: root }),
  }))

  return (
    <AssessmentPageShell>
      <AssessmentFrame demo={false} title={`${data.examName} · ${subjectName}`} subtitle="Select a previous-year subject test." backHref={`${root.split('/').slice(0, -1).join('/')}`} backLabel="Subjects">
        {items.length ? <FlowGrid items={items} /> : <p className="sb-empty-state">No papers contain questions for this subject yet.</p>}
      </AssessmentFrame>
    </AssessmentPageShell>
  )
}
