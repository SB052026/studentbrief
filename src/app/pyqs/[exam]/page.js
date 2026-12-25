import AssessmentPageShell from '@/components/public/AssessmentPageShell'
import { AssessmentFrame, FlowGrid } from '@/components/public/AssessmentFlow'
export default async function PyqExamPage({ params }) {
 const { exam } = await params
 return <AssessmentPageShell><AssessmentFrame title={exam.toUpperCase() + ' PYQs'} subtitle="Select the examination." backHref="/pyqs" backLabel="PYQs"><FlowGrid items={[{title:'SSC CGL',description:'Combined Graduate Level Examination',icon:'📘',href:`/pyqs/${exam}/cgl`}]} /></AssessmentFrame></AssessmentPageShell>
}