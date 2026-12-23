import Link from 'next/link'
import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import { createClient } from '@/lib/supabase/server'
import { formatDate } from '@/lib/utils'
import { ExplorerHeading, ResourceList } from '@/components/public/ExplorerShell'

export default async function JobsExplorerCategoryPage({ params }) {
  const { category } = await params
  const supabase = await createClient()

  const { data: cat } = await supabase
    .from('job_categories')
    .select('*')
    .eq('slug', category)
    .single()

  const { data: jobs } = await supabase
    .from('jobs')
    .select('id, title, last_date, education')
    .eq('category_id', cat?.id)
    .order('created_at', { ascending: false })

  return (
    <div className="page-wrapper">
      <Navbar />
      <main className="sb-page-container">
        <ExplorerHeading title={cat?.icon ? `${cat.icon} ${cat.name}` : cat?.name || 'Jobs'} subtitle="Select job to view details" backHref="/jobs-explorer" backLabel="Jobs" />
        <ResourceList items={jobs || []} getHref={(item) => `/jobs-explorer/${category}/${item.id}`} getMeta={(item) => item.last_date ? `Last Date: ${formatDate(item.last_date)}` : ''} emptyLabel="No jobs found" />
      </main>
      <Footer />
    </div>
  )
}
