import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import { createClient } from '@/lib/supabase/server'
import { ExplorerHeading, ResourceList } from '@/components/public/ExplorerShell'

export default async function SyllabusCategoryPage({ params }) {
  const { category } = await params
  const supabase = await createClient()

  const { data: cat } = await supabase
    .from('job_categories')
    .select('*')
    .eq('slug', category)
    .single()

  const { data: jobs } = await supabase
    .from('jobs')
    .select('id, title, apply_link')
    .eq('category_id', cat?.id)
    .order('created_at', { ascending: false })

  return (
    <div className="page-wrapper">
      <Navbar />
      <main className="sb-page-container">
        <ExplorerHeading title={cat?.icon ? `${cat.icon} ${cat.name}` : cat?.name || 'Syllabus'} subtitle="Select exam to view syllabus" backHref="/syllabus-explorer" backLabel="Syllabus" />
        <ResourceList items={jobs || []} getHref={(item) => `/syllabus-explorer/${category}/${item.id}`} getMeta={(item) => ''} emptyLabel="No exams found in this category" />
      </main>
      <Footer />
    </div>
  )
}
