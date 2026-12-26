import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { PublicCardGrid, PublicPageFrame } from '@/components/public/PublicCatalog'

export default async function ExamCategoryPage({ params }) {
  const { exam } = await params
  const supabase = await createClient()
  const { data: category, error: categoryError } = await supabase
    .from('job_categories')
    .select('id,name,slug')
    .eq('slug', exam)
    .maybeSingle()

  if (categoryError) console.error('Exam category lookup failed:', categoryError.message)
  if (!category) notFound()

  const { data: exams, error: examsError } = await supabase
    .from('exam_catalog')
    .select('id,name,slug')
    .eq('category_id', category.id)
    .eq('is_active', true)
    .order('name', { ascending: true })

  if (examsError) console.error('Exam catalog load failed:', examsError.message)

  const items = (exams || []).map((item) => ({
    ...item,
    description: 'View exam updates and preparation resources',
  }))

  return <div className="page-wrapper"><Navbar /><PublicPageFrame title={category.name + ' Exams'} subtitle="Select an exam to view its updates and preparation resources." backHref="/exam-categories" backLabel="Exam Categories">
    {items.length ? <PublicCardGrid items={items} getHref={(item) => `/exam-categories/${encodeURIComponent(category.slug)}/${encodeURIComponent(item.slug)}`} demo={false} /> : <div className="sb-empty-state">No exams have been added to this category yet.</div>}
  </PublicPageFrame><Footer /></div>
}
