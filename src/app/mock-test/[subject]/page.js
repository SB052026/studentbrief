import AssessmentPageShell from '@/components/public/AssessmentPageShell'
import { AssessmentFrame, FlowGrid, LevelQuestionGrid } from '@/components/public/AssessmentFlow'
export default async function MockSubjectPage({ params }) {
 const { subject } = await params
 if (subject === 'mixed-all-subjects') return <AssessmentPageShell><AssessmentFrame title="Mixed All Subjects" subtitle="Choose difficulty and test length." backHref="/mock-test" backLabel="Mock Test"><LevelQuestionGrid flow="Mock Test · Mixed All Subjects" counts={[20,40,100]}/></AssessmentFrame></AssessmentPageShell>
 return <AssessmentPageShell><AssessmentFrame title="Subject Wise" subtitle="Choose a Hindi practice format." backHref="/mock-test" backLabel="Mock Test"><FlowGrid items={[
 {title:'Hindi (Separate Topics Wise)',description:'Choose a grammar topic such as Sandhi.',icon:'📖',href:'/mock-test/subject-wise/hindi-separate-topics-wise'},
 {title:'Hindi (Mix All Topics)',description:'Practice a mix of Hindi topics.',icon:'📚',href:'/mock-test/subject-wise/hindi-mix-all-topics'}
 ]}/></AssessmentFrame></AssessmentPageShell>
}