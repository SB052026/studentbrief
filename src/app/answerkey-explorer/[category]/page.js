import Link from 'next/link'
import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import { createClient } from '@/lib/supabase/server'
import { formatDate } from '@/lib/utils'
import { ExplorerHeading, ResourceList } from '@/components/public/ExplorerShell'

export default async function AnswerKeyCategoryPage({ params }) {
  const { category } = await params
  const supabase = await createClient()
  const { data: cat } = await supabase.from('answerkey_categories').select('*').eq('slug', category).single()
  const { data: items } = await supabase.from('answerkeys').select('id, title, exam_date').eq('category_id', cat?.id).order('created_at', { ascending: false })

  return (
    <div className="page-wrapper">
      <Navbar />
      <main className="sb-page-container">
        <ExplorerHeading title={cat?.icon ? `${cat.icon} ${cat.name}` : cat?.name || 'Answer Keys'} subtitle="Select answer key to view details" backHref="/answerkey-explorer" backLabel="Answer Keys" />
        <ResourceList items={items || []} getHref={(item) => `/answerkey-explorer/${category}/${item.id}`} getMeta={(item) => item.exam_date ? `Exam: ${formatDate(item.exam_date)}` : ''} emptyLabel="No answer keys found" />
      </main>
      <Footer />
    </div>
  )
}
