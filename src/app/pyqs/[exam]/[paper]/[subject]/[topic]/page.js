import AssessmentPageShell from '@/components/public/AssessmentPageShell'
import { AssessmentFrame, FlowGrid, LevelQuestionGrid } from '@/components/public/AssessmentFlow'
export default async function PyqTopicPage({ params }) {
 const { exam, paper, subject, topic } = await params
 const root = `/pyqs/${exam}/${paper}`
 if (subject === 'subjects-wise' && topic === 'hindi-separate-topics-wise') return <AssessmentPageShell><AssessmentFrame title="Hindi · Separate Topics" subtitle="Choose a topic." backHref={`${root}/subjects-wise`} backLabel="Subjects Wise"><FlowGrid items={[{title:'Sandhi',description:'Hindi grammar · DEMO topic set',icon:'📗',href:`${root}/subjects-wise/hindi-separate-topics-wise/sandhi`}]} /></AssessmentFrame></AssessmentPageShell>
 const isYear = subject === 'year-wise'
 return <AssessmentPageShell><AssessmentFrame title={isYear ? 'SSC CGL · 10 Oct 2021 · Shift 2' : 'Hindi · Mixed All Topics'} subtitle="Choose difficulty and question count." backHref={isYear ? `${root}/year-wise` : `${root}/subjects-wise`} backLabel="Back"><LevelQuestionGrid flow={isYear ? 'PYQ SSC CGL Year Wise · 10 Oct 2021 Shift 2' : 'PYQ SSC CGL Hindi Mixed All Topics'} counts={[20,40,100]} backHref={isYear ? `${root}/year-wise` : `${root}/subjects-wise`}/></AssessmentFrame></AssessmentPageShell>
}