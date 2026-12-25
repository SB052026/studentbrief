import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import { PublicPageFrame, PublicCardGrid } from '@/components/public/PublicCatalog'

export default function LiveTestPage() {
 const details = [
  { name: 'Full Mock Live Test', slug: 'full', description: '100 Questions · 90 Minutes · Demo schedule' },
  { name: 'Select Language', slug: 'language', description: 'English and Hindi practice interface' },
 ]
 return <div className="page-wrapper"><Navbar /><PublicPageFrame title="Live Test" subtitle="Compete with your own preparation goals. This sample event is a demonstration, not a scheduled official test.">
  <div style={{background:'#fff',border:'1px solid #e2e8f0',borderRadius:14,padding:18,marginBottom:16}}>
   <span style={{display:'inline-block',background:'#fff1e6',color:'#C22805',padding:'4px 9px',borderRadius:99,fontWeight:800,fontSize:'.7rem'}}>DEMO EVENT</span>
   <h2 style={{color:'#26075F',fontSize:'1.1rem',fontWeight:800,marginTop:10}}>Full Mock Live Test</h2>
   <p style={{color:'#64748b',fontSize:'.85rem',marginTop:6}}>100 Questions · 90 Minutes · Quantitative Aptitude, English, General Awareness and Reasoning.</p>
   <p style={{color:'#64748b',fontSize:'.8rem',marginTop:10}}>No countdown or start-time restriction is applied in this demo.</p>
   <a href="/practice-demo" className="btn-primary" style={{marginTop:14,textDecoration:'none'}}>Start Demo Test</a>
  </div>
  <PublicCardGrid items={details} demo={false} getHref={() => '/practice-demo'} />
 </PublicPageFrame><Footer /></div>
}
