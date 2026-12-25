import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import { demoSubjects } from '@/lib/public-demo-data'
import { PublicCardGrid, PublicPageFrame } from '@/components/public/PublicCatalog'

export default function MockTestPage() {
 const subjects = demoSubjects.map((name, i) => ({ slug: ['hindi','english','general-awareness','quantitative-aptitude','reasoning','static-gk','current-affairs'][i], name, description: 'Subject-wise practice · Easy, Medium and Hard' }))
 return <div className="page-wrapper"><Navbar /><PublicPageFrame title="Mock Test (Subject wise)" subtitle="Choose a subject, then select a topic and difficulty." >
  <PublicCardGrid items={subjects} getHref={(x) => `/mock-test/${x.slug}`} />
  <h2 style={{ margin: '24px 0 12px', color: '#26075F' }}>Test length</h2>
  <PublicCardGrid demo={false} items={[{slug:'short',name:'20 Questions'},{slug:'half',name:'Half Test · 40 Questions'},{slug:'full',name:'Full Test · 100 Questions'}]} getHref={() => '/practice-demo'} />
 </PublicPageFrame><Footer /></div>
}
