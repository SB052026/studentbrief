import AssessmentPageShell from '@/components/public/AssessmentPageShell'
import { AssessmentFrame, FlowGrid, LevelQuestionGrid } from '@/components/public/AssessmentFlow'
export default async function PyqBranchPage({ params }) {
 const { exam, paper, subject } = await params
 const root = `/pyqs/${exam}/${paper}`
 if (subject === 'year-wise') return <AssessmentPageShell><AssessmentFrame title="SSC CGL · Year Wise" subtitle="Choose the paper and shift." backHref={root} backLabel="SSC CGL"><FlowGrid items={[{title:'SSC CGL Shift 2nd · 10 Oct 2021',description:'Previous-year paper · DEMO',icon:'📝',href:`${root}/year-wise/ssc-cgl-shift-2nd-10-oct-2021`}]} /></AssessmentFrame></AssessmentPageShell>
 if (subject === 'subjects-wise') return <AssessmentPageShell><AssessmentFrame title="SSC CGL · Subjects Wise" subtitle="Choose a Hindi practice format." backHref={root} backLabel="SSC CGL"><FlowGrid items={[
 {title:'Hindi (Mixed All Topics)',description:'Questions from all Hindi topics together.',icon:'📖',href:`${root}/subjects-wise/hindi-mixed-all-topics`},
 {title:'Hindi (Separate Topics Wise)',description:'Choose a topic such as Sandhi.',icon:'📚',href:`${root}/subjects-wise/hindi-separate-topics-wise`}
 ]}/></AssessmentFrame></AssessmentPageShell>
 return <AssessmentPageShell><AssessmentFrame title="PYQs" subtitle="Choose a practice route." backHref={root} backLabel="SSC CGL"><LevelQuestionGrid flow="PYQ SSC CGL" counts={[20,40,100]}/></AssessmentFrame></AssessmentPageShell>
}