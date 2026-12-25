import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import { demoExamCategories, demoSscExams } from '@/lib/public-demo-data'
import { PublicCardGrid, PublicPageFrame } from '@/components/public/PublicCatalog'

export default async function PyqExamPage({ params }) {
 const { exam } = await params
 const category = demoExamCategories.find(x => x.slug === exam) || demoExamCategories[0]
 const exams = exam === 'ssc' ? demoSscExams : [{slug:'main',name:category.name,description:category.description}]
 return <div className="page-wrapper"><Navbar /><PublicPageFrame title={category.name + ' PYQs'} subtitle="Select the exam." backHref="/pyqs" backLabel="PYQs"><PublicCardGrid items={exams} getHref={(x) => `/pyqs/${exam}/${x.slug}`} /></PublicPageFrame><Footer /></div>
}
