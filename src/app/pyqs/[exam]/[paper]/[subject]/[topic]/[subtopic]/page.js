import AssessmentPageShell from '@/components/public/AssessmentPageShell'
import { AssessmentFrame, LevelQuestionGrid } from '@/components/public/AssessmentFlow'
export default async function PyqSeparateTopicPage({ params }) {
 const { exam, paper, subject, topic, subtopic } = await params
 return <AssessmentPageShell><AssessmentFrame title={subtopic.replaceAll('-',' ').replace(/\\b\\w/g,c=>c.toUpperCase())} subtitle="Choose difficulty and question count." backHref={`/pyqs/${exam}/${paper}/${subject}/${topic}`} backLabel="Hindi Topics"><LevelQuestionGrid flow={`PYQ SSC CGL Hindi ${subtopic}`} counts={[10,15,20]} backHref={`/pyqs/${exam}/${paper}/${subject}/${topic}`}/></AssessmentFrame></AssessmentPageShell>
}