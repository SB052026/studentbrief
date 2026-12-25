import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import { PublicCardGrid, PublicPageFrame } from '@/components/public/PublicCatalog'

export default async function MockTopicPage({ params }) {
 const { subject, topic } = await params
 const levels = ['Easy','Medium','Hard'].map((name) => ({ slug: name.toLowerCase(), name, description: 'Practice questions with instant feedback' }))
 return <div className="page-wrapper"><Navbar /><PublicPageFrame title={topic.replaceAll('-',' ').replace(/\b\w/g,c=>c.toUpperCase())} subtitle="Choose difficulty and question count." backHref={`/mock-test/${subject}`} backLabel="Topics">
  <PublicCardGrid items={levels} getHref={(x) => `/practice-demo?subject=${subject}&topic=${topic}&level=${x.slug}`} />
  <p style={{ color:'#64748b', marginTop:16, fontSize:'.85rem' }}>DEMO DATA · Question sets are sample practice content, not official exam papers.</p>
 </PublicPageFrame><Footer /></div>
}
