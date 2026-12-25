import AssessmentPageShell from '@/components/public/AssessmentPageShell'
import { AssessmentFrame, FlowGrid, LevelQuestionGrid } from '@/components/public/AssessmentFlow'
export default async function MockTopicPage({ params }) {
 const { subject, topic } = await params
 if (topic === 'hindi-separate-topics-wise') return <AssessmentPageShell><AssessmentFrame title="Hindi · Separate Topics Wise" subtitle="Choose a topic." backHref="/mock-test/subject-wise" backLabel="Subject Wise"><FlowGrid items={[{title:'Sandhi',description:'Hindi grammar · DEMO topic set',icon:'📗',href:'/mock-test/subject-wise/hindi-separate-topics-wise/sandhi'}]}/></AssessmentFrame></AssessmentPageShell>
 if (topic === 'hindi-mix-all-topics') return <AssessmentPageShell><AssessmentFrame title="Hindi · Mix All Topics" subtitle="Choose difficulty and test length." backHref="/mock-test/subject-wise" backLabel="Subject Wise"><LevelQuestionGrid flow="Mock Test · Hindi Mixed All Topics" counts={[20,40,100]} backHref="/mock-test/subject-wise"/></AssessmentFrame></AssessmentPageShell>
 return <AssessmentPageShell><AssessmentFrame title="Mock Test" subtitle="Choose a topic." backHref="/mock-test" backLabel="Mock Test"><FlowGrid items={[]}/></AssessmentFrame></AssessmentPageShell>
}