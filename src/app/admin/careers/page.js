'use client'
import { useCallback, useEffect, useState } from 'react'
import { pageTitle } from '@/lib/adminStyles'
const card={background:'#fff',border:'1px solid #e2e8f0',borderRadius:14,padding:18,boxShadow:'0 2px 8px rgba(15,23,42,.04)',minWidth:0}
const label={display:'block',color:'#334155',fontSize:12,fontWeight:800,marginBottom:6}
const field={width:'100%',minWidth:0,boxSizing:'border-box',border:'1px solid #cbd5e1',borderRadius:9,padding:'10px 11px',fontSize:13,color:'#0f172a',background:'#fff',marginBottom:12}
const primary={border:0,borderRadius:9,background:'#1d3b78',color:'#fff',padding:'10px 15px',fontWeight:800,cursor:'pointer'}
const secondary={border:'1px solid #cbd5e1',borderRadius:9,background:'#fff',color:'#334155',padding:'9px 13px',fontWeight:700,cursor:'pointer'}
const danger={...secondary,color:'#b91c1c',borderColor:'#fecaca'}
const initial={title:'',company_name:'Student Brief',department:'',location:'',job_type:'Full Time',experience:'',salary:'',description:'',requirements:'',work_items:[],eligibility:[],education:[],last_date:'',is_active:true,order_no:'0'}
async function api(action,payload={},method='POST'){const r=await fetch('/api/admin/careers',{method,headers:method==='POST'?{'Content-Type':'application/json'}:undefined,body:method==='POST'?JSON.stringify({action,...payload}):undefined,cache:'no-store'});const d=await r.json().catch(()=>({}));if(!r.ok||!d.ok)throw new Error(d.error||'Request failed');return d}
function Field({title,children}){return <div><label style={label}>{title}</label>{children}</div>}
function Multi({title,options,selected,onChange,onAdd}) {
 return <details style={{marginBottom:14,border:'1px solid #e2e8f0',borderRadius:10,padding:11}}>
  <summary style={{cursor:'pointer',fontSize:13,fontWeight:800,color:'#334155'}}>{title} · {selected.length} selected</summary>
  <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(160px,1fr))',gap:8,marginTop:12}}>
   {(options||[]).map(x=><label key={x} style={{display:'flex',alignItems:'center',gap:7,fontSize:12,color:'#334155',padding:'6px 2px'}}>
    <input type="checkbox" checked={selected.includes(x)} onChange={e=>onChange(e.target.checked?[...selected,x]:selected.filter(v=>v!==x))}/>{x}
   </label>)}
  </div>
  <button type="button" style={{...secondary,marginTop:10}} onClick={onAdd}>+ Add custom option</button>
 </details>
}
export default function AdminCareersPage(){
 const [careers,setCareers]=useState([]),[settings,setSettings]=useState(null),[form,setForm]=useState(initial),[editing,setEditing]=useState(''),[showForm,setShowForm]=useState(false),[applicants,setApplicants]=useState({}),[expanded,setExpanded]=useState(''),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[message,setMessage]=useState(''),[companyDraft,setCompanyDraft]=useState(''),[visible,setVisible]=useState(true),[locked,setLocked]=useState(false)
 const load=useCallback(async()=>{setLoading(true);setMessage('');try{const d=await api('',{},'GET');setCareers(d.careers||[]);setSettings(d.settings);setCompanyDraft(d.settings?.company_info||'');setVisible(d.settings?.company_info_visible!==false);setLocked(d.settings?.company_info_locked===true)}catch(e){setMessage(e.message)}finally{setLoading(false)}},[])
 useEffect(()=>{load()},[load])
 async function loadApplicants(id){try{const r=await fetch('/api/admin/careers?careerId='+encodeURIComponent(id),{cache:'no-store'});const d=await r.json();if(!r.ok||!d.ok)throw Error(d.error);setApplicants(p=>({...p,[id]:d.applicants||[]}))}catch(e){setMessage(e.message)}}
 function edit(item){setEditing(item.id);setForm({...initial,...item,work_items:item.work_items||[],eligibility:item.eligibility||[],education:item.education||[],order_no:String(item.order_no||0)});setShowForm(true);window.scrollTo({top:0,behavior:'smooth'})}
 function reset(){setForm(initial);setEditing('');setShowForm(false)}
 async function save(e){e.preventDefault();setBusy(true);try{await api('save',{...form,id:editing||undefined,is_active:form.is_active===true});reset();await load();setMessage('Vacancy saved.')}catch(e){setMessage(e.message)}finally{setBusy(false)}}
 async function saveSettings(next={}){const d=await api('settings',{company_info:companyDraft,company_info_locked:(next.company_info_locked ?? (companyDraft !== settings?.company_info ? true : locked)),company_info_visible:visible,work_options:settings?.work_options||[],eligibility_options:settings?.eligibility_options||[],education_options:settings?.education_options||[],...next});setSettings(d.settings);setCompanyDraft(d.settings.company_info);setLocked(d.settings.company_info_locked);setVisible(d.settings.company_info_visible)}
 async function addOption(key,title){const value=window.prompt('Add '+title);if(!value?.trim()||(settings?.[key]||[]).includes(value.trim()))return;try{setBusy(true);await saveSettings({[key]:[...(settings?.[key]||[]),value.trim()]});setMessage('Option added.')}catch(e){setMessage(e.message)}finally{setBusy(false)}}
 async function removeCareer(id){if(!window.confirm('Permanently delete this vacancy? Its applications and resumes will also be deleted.'))return;try{setBusy(true);await api('delete',{id});await load();setMessage('Vacancy deleted.')}catch(e){setMessage(e.message)}finally{setBusy(false)}}
 async function applicantAction(action,id,extra={}){try{setBusy(true);const d=await api(action,{id,...extra});if(action==='resume'){window.open(d.url,'_blank','noopener,noreferrer');return}await loadApplicants(expanded);setMessage(action==='delete-applicant'?'Applicant permanently deleted.':'Applicant status updated.')}catch(e){setMessage(e.message)}finally{setBusy(false)}}
 const expired=x=>x.last_date&&x.last_date<new Date().toISOString().slice(0,10)
 return <div style={{maxWidth:1100,margin:'0 auto'}}>
 <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:12,flexWrap:'wrap',marginBottom:16}}><h1 style={pageTitle}>Career Management</h1><button style={primary} onClick={()=>{reset();setShowForm(true)}}>+ New Vacancy</button></div>
 {message&&<p role="status" style={{background:'#eff6ff',color:'#1e40af',padding:10,borderRadius:9,fontSize:13}}>{message}</p>}
 <section style={{...card,marginBottom:16}}><h2 style={{fontSize:16,fontWeight:900,color:'#172f68',margin:'0 0 12px'}}>Reusable Company Information</h2><Field title="Company information"><textarea style={{...field,minHeight:100,resize:'vertical',opacity:locked ? 0.65 : 1}} value={companyDraft} disabled={locked} onChange={e=>setCompanyDraft(e.target.value)} placeholder="Company overview, culture and benefits..."/></Field>
 <div style={{display:'flex',gap:16,flexWrap:'wrap',alignItems:'center',marginBottom:12}}>
  <button type="button" role="switch" aria-checked={locked} onClick={async()=>{try{setBusy(true);await saveSettings({company_info_locked:!locked});setMessage(!locked?"Company information locked.":"Company information unlocked for editing.")}catch(e){setMessage(e.message)}finally{setBusy(false)}}} style={{display:"inline-flex",alignItems:"center",gap:9,border:0,background:"transparent",padding:0,color:"#334155",fontSize:13,fontWeight:800,cursor:"pointer"}}><span style={{width:42,height:24,borderRadius:20,background:locked?"#1d3b78":"#cbd5e1",display:"inline-flex",alignItems:"center",padding:3,boxSizing:"border-box",transition:"background .15s"}}><span style={{width:18,height:18,borderRadius:"50%",background:"#fff",transform:locked?"translateX(18px)":"translateX(0)",transition:"transform .15s"}}/></span>{locked?"Locked":"Unlocked"} (edit lock)</button>
  <label style={{display:'flex',gap:8,alignItems:'center',fontSize:13,fontWeight:700}}><input type="checkbox" checked={visible} onChange={e=>setVisible(e.target.checked)}/>{visible?'ON: visible publicly':'OFF: hidden publicly'}</label>
  <button style={primary} disabled={busy} onClick={async()=>{try{setBusy(true);await saveSettings({company_info_locked:true});setMessage('Company information saved and locked.')}catch(e){setMessage(e.message)}finally{setBusy(false)}}}>Save & Lock</button>
  <button style={secondary} disabled={busy} onClick={async()=>{try{setBusy(true);await saveSettings({company_info_locked:true});setMessage('Company information saved and locked.')}catch(e){setMessage(e.message)}finally{setBusy(false)}}}>Save Settings</button>
 </div>
 <p style={{fontSize:11,color:'#64748b',margin:'0 0 12px'}}>Locked content remains reusable across vacancies. Unlock to edit. Visibility is independent.</p>
 </section>
 {showForm&&<form onSubmit={save} style={{...card,marginBottom:16}}><h2 style={{fontSize:16,fontWeight:900,color:'#172f68',margin:'0 0 14px'}}>{editing?'Edit vacancy':'Create vacancy'}</h2>
 <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(220px,1fr))',gap:'0 12px'}}>
 <Field title="Company Name *"><input style={field} required maxLength={120} value={form.company_name||''} onChange={e=>setForm(p=>({...p,company_name:e.target.value}))}/></Field>
 <Field title="Job Title *"><input style={field} required maxLength={160} value={form.title} onChange={e=>setForm(p=>({...p,title:e.target.value}))} placeholder="e.g. Content Writer"/></Field>
 <Field title="Company Location"><input style={field} value={form.location||''} onChange={e=>setForm(p=>({...p,location:e.target.value}))} placeholder="City / Remote"/></Field>
 <Field title="Department"><input style={field} value={form.department||''} onChange={e=>setForm(p=>({...p,department:e.target.value}))}/></Field>
 <Field title="Job Type"><select style={field} value={form.job_type} onChange={e=>setForm(p=>({...p,job_type:e.target.value}))}>{['Hybrid','Work From Home','Full Time','Part Time','Remote'].map(x=><option key={x}>{x}</option>)}</select></Field>
 <Field title="Required Experience"><input style={field} value={form.experience||''} onChange={e=>setForm(p=>({...p,experience:e.target.value}))} placeholder="Fresher / 2 years"/></Field>
 <Field title="Salary Range / Stipend (optional)"><input style={field} value={form.salary||''} onChange={e=>setForm(p=>({...p,salary:e.target.value}))} placeholder="₹15,000–₹25,000 / month"/></Field>
 <Field title="Application Last Date"><input style={field} type="date" min={new Date().toISOString().slice(0,10)} value={form.last_date||''} onChange={e=>setForm(p=>({...p,last_date:e.target.value}))}/></Field>
 <Field title="Display Order"><input style={field} type="number" min="0" max="9999" value={form.order_no} onChange={e=>setForm(p=>({...p,order_no:e.target.value}))}/></Field>
 <Field title="Publication"><select style={field} value={String(form.is_active)} onChange={e=>setForm(p=>({...p,is_active:e.target.value==='true'}))}><option value="true">Published</option><option value="false">Draft / Hidden</option></select></Field></div>
 <Field title="Job Work / Responsibilities"><textarea style={{...field,minHeight:75}} value={form.description||''} onChange={e=>setForm(p=>({...p,description:e.target.value}))} placeholder="Describe role and responsibilities..."/></Field>
 <Field title="Additional Requirements"><textarea style={{...field,minHeight:65}} value={form.requirements||''} onChange={e=>setForm(p=>({...p,requirements:e.target.value}))}/></Field>
 <Multi title="Job work items" options={settings?.work_options||[]} selected={form.work_items||[]} onChange={v=>setForm(p=>({...p,work_items:v}))} onAdd={()=>addOption('work_options','job work item')}/>
 <Multi title="Eligibility" options={settings?.eligibility_options||[]} selected={form.eligibility||[]} onChange={v=>setForm(p=>({...p,eligibility:v}))} onAdd={()=>addOption('eligibility_options','eligibility')}/>
 <Multi title="Education" options={settings?.education_options||[]} selected={form.education||[]} onChange={v=>setForm(p=>({...p,education:v}))} onAdd={()=>addOption('education_options','education qualification')}/>
 <div style={{display:'flex',gap:9,flexWrap:'wrap'}}><button disabled={busy} style={primary}>{busy?'Saving...':editing?'Update Vacancy':'Publish Vacancy'}</button><button type="button" style={secondary} onClick={reset}>Cancel</button></div></form>}
 <h2 style={{fontSize:17,fontWeight:900,color:'#172f68',margin:'22px 0 12px'}}>Vacancies & Applicants</h2>
 {loading ? <p>Loading vacancies...</p> : careers.length === 0 ? (
   <div style={card}>No vacancies created yet.</div>
 ) : (
   <div style={{display:'grid',gap:12}}>
    {careers.map(item => (
     <article key={item.id} style={card}>
      <div style={{display:'flex',justifyContent:'space-between',gap:12,flexWrap:'wrap'}}>
       <div style={{minWidth:0,flex:1}}>
        <h3 style={{margin:'0 0 5px',fontSize:15,color:'#172f68'}}>{item.title}</h3>
        <p style={{margin:0,fontSize:12,color:'#64748b'}}>{item.company_name||'Student Brief'} · {item.location||'Location not set'} · {item.job_type} · {item.is_active?'Published':'Draft'}{expired(item)?' · EXPIRED':''}</p>
        <p style={{margin:'5px 0 0',fontSize:12,color:'#475569'}}>Applicants: {applicants[item.id]?.length??'Load list'}{item.salary?' · '+item.salary:''}{item.last_date?' · Apply by '+item.last_date:''}</p>
       </div>
       <div style={{display:'flex',gap:7,alignItems:'flex-start',flexWrap:'wrap'}}>
        <button style={secondary} onClick={()=>edit(item)}>Edit</button>
        <button style={secondary} onClick={async()=>{setExpanded(expanded===item.id?'':item.id);if(expanded!==item.id)await loadApplicants(item.id)}}>Applicants</button>
        <button style={danger} onClick={()=>removeCareer(item.id)}>Delete</button>
       </div>
      </div>
      {expanded===item.id ? (
       <div style={{marginTop:14,paddingTop:13,borderTop:'1px solid #e2e8f0'}}>
        <h4 style={{fontSize:13,fontWeight:900,color:'#334155',margin:'0 0 10px'}}>Applications ({(applicants[item.id]||[]).length})</h4>
        {(applicants[item.id]||[]).length===0 ? <p style={{fontSize:12,color:'#64748b'}}>No applications for this vacancy.</p> : (
         (applicants[item.id]||[]).map(app => (
          <div key={app.id} style={{border:'1px solid #e2e8f0',borderRadius:10,padding:12,marginBottom:9}}>
           <div style={{display:'flex',justifyContent:'space-between',gap:12,flexWrap:'wrap'}}>
            <strong style={{fontSize:13,color:'#172f68'}}>{app.applicant_name}</strong>
            <span style={{fontSize:11,color:'#64748b'}}>{new Date(app.created_at).toLocaleString('en-IN')}</span>
           </div>
           <p style={{fontSize:12,color:'#334155',margin:'6px 0',overflowWrap:'anywhere'}}>{app.mobile} · {app.email} · {app.city}</p>
           <p style={{fontSize:12,color:'#475569',margin:'4px 0'}}>Skills: {app.skills||'—'} · Experience: {app.experience||'—'}</p>
           <div style={{display:'flex',gap:8,flexWrap:'wrap',alignItems:'center',marginTop:8}}>
            <select style={{...field,width:'auto',margin:0}} value={app.status} onChange={e=>applicantAction('status',app.id,{status:e.target.value})}>
             <option>Pending</option><option>Shortlisted</option><option>Rejected</option>
            </select>
            {app.resume_path ? <button style={secondary} disabled={busy} onClick={()=>applicantAction('resume',app.id)}>View PDF</button> : null}
            <button style={danger} disabled={busy} onClick={()=>{if(window.confirm('Permanently delete this applicant and their uploaded resume?'))applicantAction('delete-applicant',app.id)}}>Delete Applicant</button>
           </div>
          </div>
         ))
        )}
       </div>
      ) : null}
     </article>
    ))}
   </div>
 )}
 </div>
}
