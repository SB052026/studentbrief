'use client'
import { useEffect, useState } from 'react'
import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
const card={background:'#fff',border:'1px solid #dbe3ee',borderRadius:14,padding:20,boxShadow:'0 4px 16px rgba(15,23,42,.06)'}
const input={width:'100%',boxSizing:'border-box',border:'1px solid #cbd5e1',borderRadius:9,padding:'11px 12px',fontSize:14,color:'#0f172a',background:'#fff',marginBottom:12}
function ApplicationForm({career,onDone}) {
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[done,setDone]=useState(false)
 async function submit(e){
  e.preventDefault();setBusy(true);setError('')
  try{const formElement=e.currentTarget;const form=new FormData(formElement);form.set('career_id',career.id);const r=await fetch('/api/careers/apply',{method:'POST',body:form});const d=await r.json();if(!r.ok||!d.ok)throw Error(d.error||'Application failed.');setDone(true);formElement.reset();onDone?.()}catch(err){setError(err.message)}finally{setBusy(false)}
 }
 if(done)return <p role="status" style={{color:'#166534',fontWeight:800,fontSize:13}}>Application submitted successfully. Thank you.</p>
 return <form onSubmit={submit} style={{marginTop:16,paddingTop:15,borderTop:'1px solid #e2e8f0'}}>
  <h4 style={{fontSize:15,fontWeight:900,color:'#172f68',margin:'0 0 12px'}}>Apply for this vacancy</h4>
  <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(210px,1fr))',gap:'0 12px'}}>
   <input name="name" required minLength="2" maxLength="100" style={input} placeholder="Applicant Name"/>
   <input name="mobile" required inputMode="tel" pattern="\+?[0-9 ()-]{10,20}" style={input} placeholder="Mobile Number"/>
   <input name="email" required type="email" maxLength="254" style={input} placeholder="Email ID"/>
   <select name="gender" required defaultValue="" style={input} aria-label="Gender"><option value="" disabled>Select Gender *</option><option value="Male">Male</option><option value="Female">Female</option><option value="Other">Other</option></select>
   <input name="city" required maxLength="120" style={input} placeholder="City"/>
   <input name="experience" maxLength="200" style={input} placeholder="Experience (e.g. Fresher / 2 years)"/>
   <input name="resume" type="file" accept=".pdf,application/pdf" style={input}/>
  </div>
  <textarea name="skills" maxLength="2000" style={{...input,minHeight:85,resize:'vertical'}} placeholder="Skills"/>
  <div aria-hidden="true" style={{position:'absolute',left:'-10000px',width:1,height:1,overflow:'hidden'}}><label>Leave this field empty<input name="website" tabIndex="-1" autoComplete="off"/></label></div>
  <p style={{fontSize:11,color:'#64748b',margin:'-4px 0 12px'}}>Resume is optional. PDF only, maximum 5 MB. Your application details and resume are accessible only to authorized administrators.</p>
  {error&&<p role="alert" style={{fontSize:12,color:'#b91c1c'}}>{error}</p>}
  <button disabled={busy} style={{border:0,borderRadius:9,padding:'11px 18px',background:'#1d3b78',color:'#fff',fontWeight:800,cursor:'pointer'}}>{busy?'Submitting...':'Submit Application'}</button>
 </form>
}
export default function CareersPage(){
 const [careers,setCareers]=useState([]),[companyInfo,setCompanyInfo]=useState(''),[loading,setLoading]=useState(true),[error,setError]=useState(''),[selected,setSelected]=useState('')
 useEffect(()=>{let active=true;(async()=>{try{const r=await fetch('/api/careers',{cache:'no-store'});const d=await r.json();if(!r.ok||!d.ok)throw Error(d.error||'Vacancies could not be loaded.');if(active){setCareers(d.careers||[]);setCompanyInfo(d.companyInfo||'')}}catch(e){if(active)setError(e.message)}finally{if(active)setLoading(false)}})();return()=>{active=false}},[])
 return <div className="page-wrapper"><Navbar/><main style={{flex:1,maxWidth:900,margin:'0 auto',width:'100%',padding:'1.5rem 1rem 2.5rem'}}>
  <header style={{background:'#172f68',borderRadius:16,padding:'30px 22px',textAlign:'center',marginBottom:20}}>
   <p style={{fontSize:11,fontWeight:800,letterSpacing:2,color:'#fbbf24',margin:'0 0 8px'}}>CAREERS</p><p style={{fontSize:16,fontWeight:900,letterSpacing:1.2,color:'#fbbf24',margin:'0 0 10px'}}>Student Brief</p><h1 style={{fontSize:'clamp(25px,5vw,36px)',fontWeight:900,color:'#fff',margin:'0 0 8px'}}>Build your career with us</h1><p style={{color:'#dbeafe',fontSize:14,margin:0}}>Explore current opportunities at Student Brief.</p>
  </header>
  {companyInfo&&<section style={{...card,marginBottom:16}}><h2 style={{fontSize:17,fontWeight:900,color:'#172f68',margin:'0 0 8px'}}>About the Company</h2><p style={{fontSize:14,color:'#475569',lineHeight:1.75,whiteSpace:'pre-line',margin:0}}>{companyInfo}</p></section>}
  {loading?<p style={{textAlign:'center',padding:40,color:'#64748b'}}>Loading vacancies...</p>:error?<p role="alert" style={{...card,color:'#b91c1c'}}>{error}</p>:careers.length===0?<section style={{...card,textAlign:'center',padding:40}}><h2 style={{fontSize:20,color:'#172f68',margin:'0 0 8px'}}>No open positions right now</h2><p style={{fontSize:13,color:'#64748b',margin:0}}>Please check again later for new opportunities.</p></section>:<div style={{display:'grid',gap:14}}>
  {careers.map(c=> <article key={c.id} style={card}>
   <div style={{display:'flex',justifyContent:'space-between',gap:12,alignItems:'flex-start'}}><div style={{minWidth:0}}><p style={{fontSize:11,fontWeight:800,color:'#64748b',margin:'0 0 5px'}}>Student Brief</p><h2 style={{fontSize:19,fontWeight:900,color:'#172f68',margin:'0 0 10px'}}>{c.title}</h2></div><span style={{fontSize:11,fontWeight:800,color:'#166534',background:'#dcfce7',padding:'5px 8px',borderRadius:20,whiteSpace:'nowrap'}}>Open</span></div>
   <div style={{display:'flex',gap:7,flexWrap:'wrap',marginBottom:8}}>{[c.location,c.job_type,c.experience,c.salary&&('Salary: '+c.salary)].filter(Boolean).map((x,i)=><span key={i} style={{fontSize:11,color:'#334155',background:'#f1f5f9',padding:'5px 8px',borderRadius:20}}>{x}</span>)}</div>
   {c.last_date&&<p style={{fontSize:12,fontWeight:800,color:'#b45309',margin:'8px 0'}}>Application last date: {new Date(c.last_date+'T00:00:00').toLocaleDateString('en-IN')}</p>}
   <button type="button" aria-expanded={selected===c.id} onClick={()=>setSelected(selected===c.id?'':c.id)} style={{marginTop:7,border:'1px solid #cbd5e1',borderRadius:8,padding:'8px 12px',background:'#fff',color:'#1d3b78',fontSize:12,fontWeight:800,cursor:'pointer'}}>{selected===c.id?'Hide details':'View details & apply'}</button>
   {selected===c.id&&<div style={{marginTop:14,borderTop:'1px solid #e2e8f0',paddingTop:13}}>
    {c.description&&<div style={{marginBottom:12}}><h3 style={{fontSize:13,fontWeight:900,color:'#334155',margin:'0 0 5px'}}>Responsibilities</h3><p style={{fontSize:13,color:'#475569',lineHeight:1.7,whiteSpace:'pre-line',margin:0}}>{c.description}</p></div>}
    {c.work_items?.length>0&&<div style={{marginBottom:12}}><h3 style={{fontSize:13,fontWeight:900,color:'#334155',margin:'0 0 5px'}}>Job Work</h3><ul style={{margin:0,paddingLeft:20,color:'#475569',fontSize:13}}>{c.work_items.map(x=><li key={x}>{x}</li>)}</ul></div>}
    {c.requirements&&<div style={{marginBottom:12}}><h3 style={{fontSize:13,fontWeight:900,color:'#334155',margin:'0 0 5px'}}>Requirements</h3><p style={{fontSize:13,color:'#475569',lineHeight:1.7,whiteSpace:'pre-line',margin:0}}>{c.requirements}</p></div>}
    {c.eligibility?.length>0&&<p style={{fontSize:13,color:'#475569',margin:'6px 0'}}>Eligibility: {c.eligibility.join(', ')}</p>}
    {c.education?.length>0&&<p style={{fontSize:13,color:'#475569',margin:'6px 0'}}>Education: {c.education.join(', ')}</p>}
    <ApplicationForm career={c}/>
   </div>}
  </article>)}
  </div>}
 </main><Footer/></div>
}
