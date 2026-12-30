import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import { createClient } from '@/lib/supabase/server'
import { formatDate } from '@/lib/utils'
import { ExplorerHeading, ResourceList } from '@/components/public/ExplorerShell'
import { fetchLatestUpdates } from '@/lib/latestUpdates'

export const dynamic = 'force-dynamic'
export const metadata = {
  title: 'Latest Answer Keys 2026 - SSC, Railway, Bank | StudentBrief',
  description: 'Download Latest Answer Keys 2026 for SSC, Railway, Bank, Army & Police exams. Check correct answers and raise objections on StudentBrief.',
  openGraph: {
    title: 'Latest Answer Keys 2026 - SSC, Railway, Bank | StudentBrief',
    description: 'Download Latest Answer Keys 2026 for SSC, Railway, Bank, Army & Police exams. Check correct answers and raise objections on StudentBrief.',
    url: 'https://www.studentbrief.in',
    siteName: 'StudentBrief',
    images: [{ url: 'https://www.studentbrief.in/og-image.png' }],
    type: 'website',
  },
}

export default async function AnswerKeyExplorerPage() {
  const supabase = await createClient()
  const items = await fetchLatestUpdates(supabase, {
    updateType: 'answer_key',
    select: 'id, title, published_date, last_date, exam_date, download_last_date, result_date, objection_last_date, update_type, job_categories(name)',
  })

  return (
    <div className="page-wrapper">
      <Navbar />
      <main className="sb-page-container">
        <ExplorerHeading title=" Answer Keys" subtitle="Select an update to view full details" />
        <ResourceList
          items={items}
          getHref={(item) => "/jobs-explorer/" + item.id}
          getMeta={(item) => item.job_categories?.name || 'Answer Key'}
          getDates={(item) => ({ startDate: formatDate(item.published_date), lastDate: formatDate(item.objection_last_date) })}
          emptyLabel="No updates found"
        />
      </main>
      <Footer />
    </div>
  )
}
