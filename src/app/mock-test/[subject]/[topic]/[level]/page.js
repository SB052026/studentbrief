import AssessmentPageShell from '@/components/public/AssessmentPageShell'
import { AssessmentFrame, LevelQuestionGrid } from '@/components/public/AssessmentFlow'
export default async function MockTopicLevelPage({ params }) {
 const { subject, topic, level } = await params
 return <AssessmentPageShell><AssessmentFrame title={level.replaceAll('-',' ').replace(/\\b\\w/g,c=>c.toUpperCase())} subtitle="Choose difficulty and question count." backHref={`/mock-test/${subject}/${topic}`} backLabel="Hindi Topics"><LevelQuestionGrid flow={`Mock Test · Hindi · ${level}`} counts={[20,40,100]} backHref={`/mock-test/${subject}/${topic}`}/></AssessmentFrame></AssessmentPageShell>
}