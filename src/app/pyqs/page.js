import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import { demoExamCategories } from '@/lib/public-demo-data'
import { PublicCardGrid, PublicPageFrame } from '@/components/public/PublicCatalog'

export default function PyqsPage() {
 return <div className="page-wrapper"><Navbar /><PublicPageFrame title="PYQs (Exam wise)" subtitle="Choose an exam category to browse previous-year practice papers."><PublicCardGrid items={demoExamCategories} getHref={(x) => `/pyqs/${x.slug}`} /></PublicPageFrame><Footer /></div>
}
