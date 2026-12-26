import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import { createClient } from '@/lib/supabase/server'
import { formatDate } from '@/lib/utils'
import { ExplorerHeading, ResourceList } from '@/components/public/ExplorerShell'

export const metadata = {
  title: 'Latest Exam Results 2026 - SSC, Railway, Bank | StudentBrief',
  description: 'Check Latest Exam Results 2026 - SSC, Railway, Bank, Army, Police & more. Get direct result links and merit list on StudentBrief.',
  openGraph: {
    title: 'Latest Exam Results 2026 - SSC, Railway, Bank | StudentBrief',
    description: 'Check Latest Exam Results 2026 - SSC, Railway, Bank, Army, Police & more. Get direct result links and merit list on StudentBrief.',
    url: 'https://www.studentbrief.in',
    siteName: 'StudentBrief',
    images: [{ url: 'https://www.studentbrief.in/og-image.png' }],
    type: 'website',
  },
}

export default async function ResultsExplorerPage() {
  const supabase = await createClient()
  const { data: items } = await supabase
    .from('results')
    .select('id, title, published_date, result_date, result_categories(name)')
    .order('created_at', { ascending: false })

  return (
    <div className="page-wrapper">
      <Navbar />
      <main className="sb-page-container">
        <ExplorerHeading title="📊 Latest Results" subtitle="Select an update to view full details" />
        <ResourceList items={items || []} getHref={(item) => "/results-explorer/" + item.id} getMeta={(item) => item.result_categories?.name || 'Result'} getDates={(item) => ({ startDate: formatDate(item.published_date), lastDate: formatDate(item.result_date) })} emptyLabel="No updates found" />
      </main>
      <Footer />
    </div>
  )
}
