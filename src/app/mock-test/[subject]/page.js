import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import { demoTopics } from '@/lib/public-demo-data'
import { PublicCardGrid, PublicPageFrame } from '@/components/public/PublicCatalog'

export default async function MockSubjectPage({ params }) {
 const { subject } = await params
 const topics = demoTopics.map((name, i) => ({ slug: ['number-system','hcf-lcm','algebra','simplification','mixture-alligation','geometry','percentage'][i], name, description: 'Topic practice · 10, 15 or 20 questions' }))
 return <div className="page-wrapper"><Navbar /><PublicPageFrame title={subject.replaceAll('-',' ').replace(/\b\w/g,c=>c.toUpperCase())} subtitle="Select a topic to continue." backHref="/mock-test" backLabel="Mock Test"><PublicCardGrid items={topics} getHref={(x) => `/mock-test/${subject}/${x.slug}`} /></PublicPageFrame><Footer /></div>
}
