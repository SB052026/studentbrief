import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import { demoPaperYears } from '@/lib/public-demo-data'
import { PublicCardGrid, PublicPageFrame } from '@/components/public/PublicCatalog'

export default async function PyqYearPage({ params }) {
 const { exam, paper, subject, topic } = await params
 const shifts = demoPaperYears.flatMap(year => [1,2,3].map(shift=>({slug:`${year}-shift-${shift}`,name:`${year} · Shift ${shift}`,description:'DEMO previous-year practice set'})))
 return <div className="page-wrapper"><Navbar /><PublicPageFrame title={topic.replaceAll('-',' ').toUpperCase()} subtitle="Select year and shift. Sample papers are labelled DEMO." backHref={`/pyqs/${exam}/${paper}/${subject}`} backLabel="Topics"><PublicCardGrid items={shifts} getHref={(x)=>`/practice-demo?paper=${encodeURIComponent(x.name)}&exam=${exam}&subject=${subject}`} /></PublicPageFrame><Footer /></div>
}
