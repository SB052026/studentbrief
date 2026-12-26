import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import { createClient } from '@/lib/supabase/server'
import { PublicCardGrid, PublicPageFrame } from '@/components/public/PublicCatalog'

export const metadata = { title: 'Exam Categories | StudentBrief', description: 'Browse exam categories and preparation resources.' }

export default async function ExamCategoriesPage() {
  const supabase = await createClient()
  const { data: categories, error } = await supabase
    .from('job_categories')
    .select('id,name,slug,icon')
    .order('name', { ascending: true })

  if (error) console.error('Exam categories load failed:', error.message)

  const items = (categories || []).map((category) => ({
    ...category,
    description: 'Browse exams and preparation resources',
  }))

  return <div className="page-wrapper"><Navbar /><PublicPageFrame title="Exam Categories" subtitle="Choose an exam category to explore its exams and preparation resources.">
    {items.length ? <PublicCardGrid items={items} getHref={(item) => `/exam-categories/${encodeURIComponent(item.slug)}`} demo={false} /> : <div className="sb-empty-state">No exam categories available right now.</div>}
  </PublicPageFrame><Footer /></div>
}
