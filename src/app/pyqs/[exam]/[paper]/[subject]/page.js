import { notFound } from 'next/navigation'
import AssessmentPageShell from '@/components/public/AssessmentPageShell'
import { AssessmentFrame, FlowGrid } from '@/components/public/AssessmentFlow'
import { getPyqExamData, getPyqSubjects, getPyqInstructionHref } from '@/lib/pyp-navigation'

export default async function PyqPracticeModePage({ params }) {
  const { exam: categorySlug, paper: examSlug, subject: mode } = await params
  const data = await getPyqExamData(categorySlug, examSlug)
  if (!data) notFound()

  const root = `/pyqs/${encodeURIComponent(categorySlug)}/${encodeURIComponent(examSlug)}`
  const backHref = `${root}/${mode}`

  if (mode === 'year-wise') {
    const items = data.papers.map((paper) => ({
      title: paper.year ? String(paper.year) : paper.exam_name,
      description: [paper.exam_name, paper.duration_minutes ? `${paper.duration_minutes} minutes` : null].filter(Boolean).join(' · '),
      href: getPyqInstructionHref(paper, { backHref }),
    }))
    return (
      <AssessmentPageShell>
        <AssessmentFrame demo={false} title={`${data.examName} · Year-wise`} subtitle="Select a previous-year paper to start the test." backHref={root} backLabel={data.examName}>
          {items.length ? <FlowGrid items={items} /> : <p className="sb-empty-state">No year-wise papers are available for this exam yet.</p>}
        </AssessmentFrame>
      </AssessmentPageShell>
    )
  }

  if (mode === 'subject-wise') {
    const subjects = await getPyqSubjects(data.papers)
    const items = subjects.map((name) => ({
      title: name,
      description: 'Previous-year questions for this subject',
      href: `${root}/subject-wise/${encodeURIComponent(name)}`,
    }))
    return (
      <AssessmentPageShell>
        <AssessmentFrame demo={false} title={`${data.examName} · Subject-wise`} subtitle="Select a subject to see its available PYQ tests." backHref={root} backLabel={data.examName}>
          {items.length ? <FlowGrid items={items} /> : <p className="sb-empty-state">No subject-wise questions are available for this exam yet.</p>}
        </AssessmentFrame>
      </AssessmentPageShell>
    )
  }

  notFound()
}
