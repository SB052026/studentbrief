import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import { demoExamFeatures, demoExamCategories, demoSscExams } from '@/lib/public-demo-data'
import { PublicCardGrid, PublicPageFrame } from '@/components/public/PublicCatalog'

export default async function ExamFeaturePage({ params }) {
  const { exam, subexam } = await params
  const category = demoExamCategories.find((item) => item.slug === exam) || demoExamCategories[0]
  const selected = demoSscExams.find((item) => item.slug === subexam) || { name: category.name + ' ' + subexam.toUpperCase() }
  return <div className="page-wrapper"><Navbar /><PublicPageFrame title={selected.name} subtitle="Exam dashboard: choose a service to continue." backHref={`/exam-categories/${exam}`} backLabel={category.name}>
    <PublicCardGrid items={demoExamFeatures} demo={false} getHref={(item) => item.href} />
  </PublicPageFrame><Footer /></div>
}
