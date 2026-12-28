import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import { createClient } from '@/lib/supabase/server'
import { PublicCardGrid, PublicPageFrame } from '@/components/public/PublicCatalog'

export const metadata = {
  title: 'Exam Categories | StudentBrief',
  description: 'Browse government exam departments and their latest preparation resources.',
}

export default async function ExamCategoriesPage() {
  const supabase = await createClient()
  const { data, error } = await supabase.from('job_categories')
    .select('id, name, slug, icon, full_name, short_name, exam_info')
    .order('name')

  const departments = (data || []).map((item) => ({
    ...item,
    name: `${item.full_name || item.name}${item.short_name ? ` (${item.short_name})` : ''}`,
    description: item.exam_info || '',
  }))

  return (
    <div className="page-wrapper">
      <Navbar />
      <PublicPageFrame title="Exam Categories" subtitle="Choose a department to see its latest updates, syllabus, exam pattern, mock tests and previous papers.">
        {error ? <div className="sb-empty-state">Departments abhi load nahi ho pa rahe. Please try again.</div> : (
          <PublicCardGrid items={departments} getHref={(item) => `/exam-categories/${encodeURIComponent(item.slug)}`} demo={false} />
        )}
        {!error && departments.length === 0 ? <div className="sb-empty-state">No departments available yet.</div> : null}
      </PublicPageFrame>
      <Footer />
    </div>
  )
}
