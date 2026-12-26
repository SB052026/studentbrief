import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import { notFound } from 'next/navigation'
import { demoExamCategories, demoSscExams } from '@/lib/public-demo-data'
import { PublicCardGrid, PublicPageFrame } from '@/components/public/PublicCatalog'

export function generateStaticParams() { return demoExamCategories.map((item) => ({ exam: item.slug })) }

export default async function ExamCategoryPage({ params }) {
  const { exam } = await params
  const category = demoExamCategories.find((item) => item.slug === exam)
  if (!category) notFound()
  const exams = exam === 'ssc' ? demoSscExams : [
    { slug: 'primary', name: category.name + ' Recruitment', description: category.description },
    { slug: 'latest', name: 'Latest Notifications', description: 'Browse current exam updates and notices' },
  ]
  return <div className="page-wrapper"><Navbar /><PublicPageFrame title={category.name + ' Exams'} subtitle={category.description} backHref="/exam-categories" backLabel="Exam Categories">
    <h2 style={{ color: '#26075F', fontSize: '1.05rem', fontWeight: 800, marginBottom: '12px' }}>Select Exam</h2>
    <PublicCardGrid items={exams} getHref={(item) => `/exam-categories/${exam}/${item.slug}`} />
  </PublicPageFrame><Footer /></div>
}
