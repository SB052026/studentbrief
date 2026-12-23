import Link from 'next/link'
import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import { createClient } from '@/lib/supabase/server'
import { formatDate } from '@/lib/utils'
import { ExplorerHeading, ResourceList } from '@/components/public/ExplorerShell'

export default async function AdmitCardCategoryPage({ params }) {
  const { category } = await params
  const supabase = await createClient()
  const { data: cat } = await supabase.from('admitcard_categories').select('*').eq('slug', category).single()
  const { data: items } = await supabase.from('admitcards').select('id, title, exam_date').eq('category_id', cat?.id).order('created_at', { ascending: false })

  return (
    <div className="page-wrapper">
      <Navbar />
      <main className="sb-page-container">
        <ExplorerHeading title={cat?.icon ? `${cat.icon} ${cat.name}` : cat?.name || 'Admit Cards'} subtitle="Select admit card to view details" backHref="/admitcard-explorer" backLabel="Admit Cards" />
        <ResourceList items={items || []} getHref={(item) => `/admitcard-explorer/${category}/${item.id}`} getMeta={(item) => item.exam_date ? `Exam: ${formatDate(item.exam_date)}` : ''} emptyLabel="No admit cards found" />
      </main>
      <Footer />
    </div>
  )
}
