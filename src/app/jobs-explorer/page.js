import Link from 'next/link'
import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import { createClient } from '@/lib/supabase/server'
import { ExplorerHeading, CategoryGrid } from '@/components/public/ExplorerShell'

export const metadata = {
  title: 'Latest Govt Jobs 2026 - Railway, SSC, Bank, Army | StudentBrief',
  description: 'Find Latest Government Jobs 2026 - Railway, SSC, Bank, Army, Police & more. Get complete job details, eligibility, last date & apply link on StudentBrief.',
  openGraph: {
    title: 'Latest Govt Jobs 2026 - Railway, SSC, Bank, Army | StudentBrief',
    description: 'Find Latest Government Jobs 2026 - Railway, SSC, Bank, Army, Police & more. Get complete job details, eligibility, last date & apply link on StudentBrief.',
    url: 'https://www.studentbrief.in',
    siteName: 'StudentBrief',
    images: [{ url: 'https://www.studentbrief.in/og-image.png' }],
    type: 'website',
  },
}

export default async function JobsExplorerPage() {
  const supabase = await createClient()
  const { data: categories } = await supabase
    .from('job_categories')
    .select('*')
    .order('name')

  return (
    <div className="page-wrapper">
      <Navbar />
      <main className="sb-page-container">
        <ExplorerHeading title="💼 Latest Jobs" subtitle="Select exam category" />
        <CategoryGrid categories={categories || []} basePath="/jobs-explorer" />
      </main>
      <Footer />
    </div>
  )
}
