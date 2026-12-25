import AssessmentPageShell from '@/components/public/AssessmentPageShell'
import { AssessmentFrame, LevelQuestionGrid } from '@/components/public/AssessmentFlow'
export default async function PyqSeparateTopicPage({ params }) {
 const { exam, paper, branch, subject, topic } = await params
 return <AssessmentPageShell><AssessmentFrame title={topic.replaceAll('-',' ').replace(/\\b\\w/g,c=>c.toUpperCase())} subtitle="Choose difficulty and question count." backHref={`/pyqs/${exam}/${paper}/${branch}/${subject}`} backLabel="Hindi Topics"><LevelQuestionGrid flow={`PYQ SSC CGL Hindi ${topic}`} counts={[10,15,20]}/></AssessmentFrame></AssessmentPageShell>
}