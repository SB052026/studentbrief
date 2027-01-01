import { notFound } from 'next/navigation'
import AssessmentPageShell from '@/components/public/AssessmentPageShell'
import { AssessmentFrame, FlowGrid } from '@/components/public/AssessmentFlow'
import { getPyqExamData, getPyqSubjects, getPyqTopics, getPyqPapersForSubject, getPyqPapersForTopic, getPyqInstructionHref } from '@/lib/pyp-navigation'

export default async function PyqPracticeModePage({ params, searchParams }) {
  const { exam: categorySlug, paper: examSlug, subject: mode } = await params
  const query = await searchParams || {}
  const selectedSubject = typeof query.subject === 'string' ? query.subject.trim() : ''
  const data = await getPyqExamData(categorySlug, examSlug)
  if (!data) notFound()

  const root = `/pyqs/${encodeURIComponent(categorySlug)}/${encodeURIComponent(examSlug)}`
  const backHref = `${root}/${mode}`

  if (mode === 'year-wise') {
    const items = data.papers.filter(paper => !paper.mode || paper.mode === 'year-wise').map((paper) => ({
      title: paper.year ? String(paper.year) : paper.exam_name,
      description: [paper.exam_name, paper.shift, paper.duration_minutes ? `${paper.duration_minutes} minutes` : null].filter(Boolean).join(' · '),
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

  if (mode === 'topic-wise') {
    const subjects = await getPyqSubjects(data.papers)
    if (!selectedSubject) {
      const items = subjects.map(name => ({ title: name, description: 'Choose topics within this subject', href: `${root}/topic-wise?subject=${encodeURIComponent(name)}` }))
      return <AssessmentPageShell><AssessmentFrame demo={false} title={`${data.examName} · Topic-wise`} subtitle="Select a subject first." backHref={root} backLabel={data.examName}>{items.length ? <FlowGrid items={items}/> : <p className="sb-empty-state">No topic-wise questions are available yet.</p>}</AssessmentFrame></AssessmentPageShell>
    }
    const topics = await getPyqTopics(data.papers, selectedSubject)
    const subjectPapers = await getPyqPapersForSubject(data.papers, selectedSubject)
    const items = await Promise.all(topics.map(async topic => {
      const papers = await getPyqPapersForTopic(subjectPapers, selectedSubject, topic)
      const paper = papers[0]
      return paper ? { title: topic, description: selectedSubject, href: getPyqInstructionHref(paper, { subject: selectedSubject, topic, backHref: `${root}/topic-wise?subject=${encodeURIComponent(selectedSubject)}` }) } : null
    }))
    const validItems = items.filter(Boolean)
    return <AssessmentPageShell><AssessmentFrame demo={false} title={`${selectedSubject} · Topics`} subtitle="Select a topic to practise its previous-year questions." backHref={`${root}/topic-wise`} backLabel="Subjects">{validItems.length ? <FlowGrid items={validItems}/> : <p className="sb-empty-state">No topics are available for this subject yet.</p>}</AssessmentFrame></AssessmentPageShell>
  }

  notFound()
}
