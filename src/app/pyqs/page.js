import AssessmentPageShell from '@/components/public/AssessmentPageShell'
import { AssessmentFrame, FlowGrid } from '@/components/public/AssessmentFlow'
export default function PyqsPage() {
 return <AssessmentPageShell><AssessmentFrame title="PYQs" subtitle="Previous Year Questions · Select an exam." backHref="/" backLabel="Home"><FlowGrid items={[{title:'SSC',description:'Staff Selection Commission',icon:'🏛️',href:'/pyqs/ssc'}]} /></AssessmentFrame></AssessmentPageShell>
}