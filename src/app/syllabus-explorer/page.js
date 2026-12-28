import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import { createClient } from '@/lib/supabase/server'
import { ExplorerHeading, ResourceList } from '@/components/public/ExplorerShell'

export const metadata = {
  title: 'Exam Syllabus 2026 - SSC, Railway, Bank, Police | StudentBrief',
  description: 'Browse and view exam syllabuses uploaded for SSC, Railway, Bank, Police and other government exams on StudentBrief.',
  openGraph: {
    title: 'Exam Syllabus 2026 | StudentBrief',
    description: 'Browse and view exam syllabuses uploaded for government exams on StudentBrief.',
    url: 'https://www.studentbrief.in/syllabus-explorer',
    siteName: 'StudentBrief',
    images: [{ url: 'https://www.studentbrief.in/og-image.png' }],
    type: 'website',
  },
}

function getSyllabusTitle(item) {
  const source = String(item.exam_name || item.title || 'Exam').trim()
  const examName = source.replace(/\s+syllabus\b/ig, '').replace(/\s+/g, ' ').trim()
  return \`\${examName || 'Exam'} Syllabus\`
}

function getDepartmentSlug(examSlug) {
  const department = String(examSlug || '').split('__')[0].trim().toLowerCase()
  return /^[a-z0-9_-]{1,120}$/.test(department) ? department : 'all'
}

export default async function SyllabusExplorerPage() {
  const supabase = await createClient()
  const { data: syllabuses, error } = await supabase
    .from('syllabus')
    .select('id, title, exam_name, exam_slug, resource_type, created_at')
    .or('resource_type.eq.syllabus,resource_type.is.null')
    .order('created_at', { ascending: false })

  const items = (syllabuses || []).map((item) => ({
    ...item,
    title: getSyllabusTitle(item),
  }))

  return (
    <div className="page-wrapper">
      <Navbar />
      <main className="sb-page-container">
        <ExplorerHeading title="All Syllabuses" subtitle="Select an exam to view its syllabus." />
        <ResourceList
          items={items}
          getHref={(item) => \`/syllabus-explorer/\${getDepartmentSlug(item.exam_slug)}/\${item.id}\`}
          emptyLabel={error ? 'Syllabuses could not be loaded. Please try again later.' : 'No syllabuses have been uploaded yet.'}
        />
      </main>
      <Footer />
    </div>
  )
}
