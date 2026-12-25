import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import { demoSubjects } from '@/lib/public-demo-data'
import { PublicCardGrid, PublicPageFrame } from '@/components/public/PublicCatalog'

export default async function PyqSubjectsPage({ params }) {
 const { exam, paper } = await params
 const subjects = demoSubjects.map((name,i)=>({slug:['hindi','english','general-awareness','quantitative-aptitude','reasoning','static-gk','current-affairs'][i],name,description:'Previous year questions · Easy, Medium and Hard'}))
 return <div className="page-wrapper"><Navbar /><PublicPageFrame title={paper.toUpperCase() + ' PYQs'} subtitle="Choose a subject." backHref="/pyqs" backLabel="PYQs"><PublicCardGrid items={subjects} getHref={(x)=>`/pyqs/${exam}/${paper}/${x.slug}`} /></PublicPageFrame><Footer /></div>
}
