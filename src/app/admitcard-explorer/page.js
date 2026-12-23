import Link from 'next/link'
import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import { createClient } from '@/lib/supabase/server'
import { ExplorerHeading, CategoryGrid } from '@/components/public/ExplorerShell'

export const metadata = {
  title: 'Latest Admit Cards 2026 - Download Hall Ticket | StudentBrief',
  description: 'Download Latest Admit Cards 2026 for SSC, Railway, Bank, Army & Police exams. Get direct admit card download links on StudentBrief.',
  openGraph: {
    title: 'Latest Admit Cards 2026 - Download Hall Ticket | StudentBrief',
    description: 'Download Latest Admit Cards 2026 for SSC, Railway, Bank, Army & Police exams. Get direct admit card download links on StudentBrief.',
    url: 'https://www.studentbrief.in',
    siteName: 'StudentBrief',
    images: [{ url: 'https://www.studentbrief.in/og-image.png' }],
    type: 'website',
  },
}

export default async function AdmitCardExplorerPage() {
  const supabase = await createClient()
  const { data: categories } = await supabase.from('admitcard_categories').select('*').order('name')

  return (
    <div className="page-wrapper">
      <Navbar />
      <main className="sb-page-container">
        <ExplorerHeading title="🎫 Admit Cards" subtitle="Select category" />
        <CategoryGrid categories={categories || []} basePath="/admitcard-explorer" />
      </main>
      <Footer />
    </div>
  )
}
