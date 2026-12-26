import AssessmentPageShell from '@/components/public/AssessmentPageShell'
import { AssessmentFrame, FlowGrid } from '@/components/public/AssessmentFlow'
export default async function PyqPathPage({ params }) {
 const { exam, paper } = await params
 return <AssessmentPageShell><AssessmentFrame title="SSC CGL" subtitle="Choose how you want to practice previous-year questions." backHref={`/pyqs/${exam}`} backLabel="SSC"><FlowGrid items={[
 {title:'SSC CGL (Year wise)',description:'Select a previous-year paper and shift.',icon:'📅',href:`/pyqs/${exam}/${paper}/year-wise`},
 {title:'SSC CGL (Subjects wise)',description:'Practice mixed topics or a separate topic.',icon:'📚',href:`/pyqs/${exam}/${paper}/subjects-wise`}
 ]}/></AssessmentFrame></AssessmentPageShell>
}