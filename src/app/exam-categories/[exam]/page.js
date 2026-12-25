import Link from 'next/link'
import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import { demoExamCategories, demoSscExams, demoExamFeatures } from '@/lib/public-demo-data'
import { PublicCardGrid, PublicPageFrame } from '@/components/public/PublicCatalog'

export function generateStaticParams() { return demoExamCategories.map((item) => ({ exam: item.slug })) }

export default async function ExamCategoryPage({ params }) {
  const { exam } = await params
  const category = demoExamCategories.find((item) => item.slug === exam) || demoExamCategories[0]
  const exams = exam === 'ssc' ? demoSscExams : [
    { slug: 'primary', name: category.name + ' Recruitment', description: category.description },
    { slug: 'latest', name: 'Latest Notifications', description: 'Browse current exam updates and notices' },
  ]
  return <div className="page-wrapper"><Navbar /><PublicPageFrame title={category.name + ' Exams'} subtitle={category.description} backHref="/exam-categories" backLabel="Exam Categories">
    <h2 style={{ color: '#26075F', fontSize: '1.05rem', fontWeight: 800, marginBottom: '12px' }}>Select Exam</h2>
    <PublicCardGrid items={exams} getHref={(item) => `/exam-categories/${exam}/${item.slug}`} />
    <p style={{ color: '#64748b', fontSize: '.8rem', marginTop: '18px' }}>Popular services</p>
    <PublicCardGrid items={demoExamFeatures} demo={false} getHref={(item) => item.href} />
  </PublicPageFrame><Footer /></div>
}
