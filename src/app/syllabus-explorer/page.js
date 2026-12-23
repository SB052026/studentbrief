import Link from 'next/link'
import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import { createClient } from '@/lib/supabase/server'
import { ExplorerHeading, CategoryGrid } from '@/components/public/ExplorerShell'

export const metadata = {
  title: 'Exam Syllabus & Calendar 2026 - SSC, Railway, Bank | StudentBrief',
  description: 'Get Complete Exam Syllabus & Calendar 2026 for SSC, Railway, Bank, Army & Police exams. Download syllabus PDF on StudentBrief.',
  openGraph: {
    title: 'Exam Syllabus & Calendar 2026 - SSC, Railway, Bank | StudentBrief',
    description: 'Get Complete Exam Syllabus & Calendar 2026 for SSC, Railway, Bank, Army & Police exams. Download syllabus PDF on StudentBrief.',
    url: 'https://www.studentbrief.in',
    siteName: 'StudentBrief',
    images: [{ url: 'https://www.studentbrief.in/og-image.png' }],
    type: 'website',
  },
}

export default async function SyllabusExplorerPage() {
  const supabase = await createClient()
  const { data: categories } = await supabase
    .from('job_categories')
    .select('*')
    .order('name')

  return (
    <div className="page-wrapper">
      <Navbar />
      <main className="sb-page-container">
        <ExplorerHeading title="📚 Syllabus Explorer" subtitle="Select exam category" />
        <CategoryGrid categories={categories || []} basePath="/syllabus-explorer" />
      </main>
      <Footer />
    </div>
  )
}
