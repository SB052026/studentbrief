import Link from 'next/link'
import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import { createClient } from '@/lib/supabase/server'
import { formatDate } from '@/lib/utils'
import { ExplorerHeading, ResourceList } from '@/components/public/ExplorerShell'

export default async function ResultsCategoryPage({ params }) {
  const { category } = await params
  const supabase = await createClient()
  const { data: cat } = await supabase.from('result_categories').select('*').eq('slug', category).single()
  const { data: results } = await supabase.from('results').select('id, title, result_date, result_status').eq('category_id', cat?.id).order('created_at', { ascending: false })

  return (
    <div className="page-wrapper">
      <Navbar />
      <main className="sb-page-container">
        <ExplorerHeading title={cat?.icon ? `${cat.icon} ${cat.name}` : cat?.name || 'Results'} subtitle="Select result to view details" backHref="/results-explorer" backLabel="Results" />
        <ResourceList items={results || []} getHref={(item) => `/results-explorer/${category}/${item.id}`} getMeta={(item) => item.result_date ? `Result: ${formatDate(item.result_date)}` : ''} emptyLabel="No results found" />
      </main>
      <Footer />
    </div>
  )
}
