import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import { createClient } from '@/lib/supabase/server'
import { formatDate } from '@/lib/utils'
import { ExplorerHeading, ResourceList } from '@/components/public/ExplorerShell'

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
  const { data: items } = await supabase
    .from('admitcards')
    .select('id, title, published_date, download_last_date, admitcard_categories(name)')
    .order('created_at', { ascending: false })

  return (
    <div className="page-wrapper">
      <Navbar />
      <main className="sb-page-container">
        <ExplorerHeading title="🎫 Admit Cards" subtitle="Select an update to view full details" />
        <ResourceList items={items || []} getHref={(item) => "/admitcard-explorer/" + item.id} getMeta={(item) => item.admitcard_categories?.name || 'Admit Card'} getDates={(item) => ({ startDate: formatDate(item.published_date), lastDate: formatDate(item.download_last_date) })} emptyLabel="No updates found" />
      </main>
      <Footer />
    </div>
  )
}
