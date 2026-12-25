import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import { demoExamCategories } from '@/lib/public-demo-data'
import { PublicCardGrid, PublicPageFrame } from '@/components/public/PublicCatalog'

export const metadata = { title: 'Exam Categories | StudentBrief', description: 'Browse exam categories and preparation resources.' }

export default function ExamCategoriesPage() {
  return <div className="page-wrapper"><Navbar /><PublicPageFrame title="Exam Categories" subtitle="Choose an exam category to explore its exams and preparation resources.">
    <PublicCardGrid items={demoExamCategories} getHref={(item) => `/exam-categories/${item.slug}`} />
  </PublicPageFrame><Footer /></div>
}
