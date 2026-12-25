import AssessmentPageShell from '@/components/public/AssessmentPageShell'
import { AssessmentFrame, FlowGrid } from '@/components/public/AssessmentFlow'
export default function MockTestPage() {
 return <AssessmentPageShell><AssessmentFrame title="Mock Test" subtitle="Choose a practice mode." backHref="/" backLabel="Home"><FlowGrid items={[
 {title:'Subject Wise',description:'Practice Hindi topics separately or together.',icon:'📚',href:'/mock-test/subject-wise'},
 {title:'Mixed All Subjects',description:'A combined test across subjects.',icon:'🧠',href:'/mock-test/mixed-all-subjects'}
 ]}/></AssessmentFrame></AssessmentPageShell>
}