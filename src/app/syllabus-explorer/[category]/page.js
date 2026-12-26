import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { ExplorerHeading, ResourceList } from '@/components/public/ExplorerShell'

export default async function SyllabusCategoryPage({ params }) {
  const { category } = await params
  const supabase = await createClient()

  const { data: department } = await supabase
    .from('job_categories')
    .select('id, name, slug, icon')
    .eq('slug', category)
    .maybeSingle()

  if (!department) notFound()

  const { data: exams } = await supabase
    .from('jobs')
    .select('id, title, exam_slug, created_at')
    .eq('category_id', department.id)
    .order('created_at', { ascending: false })

  return (
    <div className="page-wrapper">
      <Navbar />
      <main className="sb-page-container">
        <ExplorerHeading
          title={department.icon ? `${department.icon} ${department.name}` : department.name}
          subtitle="Select an exam to view its syllabus"
          backHref="/syllabus-explorer"
          backLabel="All Departments"
        />
        <ResourceList
          items={exams || []}
          getHref={(item) => `/syllabus-explorer/${department.slug}/${item.id}`}
          emptyLabel="No exams found in this department"
        />
      </main>
      <Footer />
    </div>
  )
}
