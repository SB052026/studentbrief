import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import { demoTopics } from '@/lib/public-demo-data'
import { PublicCardGrid, PublicPageFrame } from '@/components/public/PublicCatalog'

export default async function PyqTopicsPage({ params }) {
 const { exam, paper, subject } = await params
 const topics = demoTopics.map((name,i)=>({slug:['number-system','hcf-lcm','algebra','simplification','mixture-alligation','geometry','percentage'][i],name,description:'Previous year topic practice'}))
 return <div className="page-wrapper"><Navbar /><PublicPageFrame title={subject.replaceAll('-',' ').toUpperCase()} subtitle="Choose a topic." backHref={`/pyqs/${exam}/${paper}`} backLabel="Subjects"><PublicCardGrid items={topics} getHref={(x)=>`/pyqs/${exam}/${paper}/${subject}/${x.slug}`} /></PublicPageFrame><Footer /></div>
}
