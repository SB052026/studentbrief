'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import { LiveTestCountdown } from '@/components/LiveTestScheduleClient'
import StateDistrictFields from '@/components/StateDistrictFields'

export default function LiveTestPage() {
 const router=useRouter()
 const [name,setName]=useState('')
 const [mobile,setMobile]=useState('')
 const [age,setAge]=useState('')
 const [city,setCity]=useState('')
 const [state,setState]=useState('')
 const [district,setDistrict]=useState('')
 const [otherDistrict,setOtherDistrict]=useState('')
 const [status,setStatus]=useState({loading:true,isOpen:false,startAt:null,serverNow:null,isScheduled:false,blocked:false,adminBlocked:false,test:null})
 const [submitting,setSubmitting]=useState(false)
 const [error,setError]=useState('')
 useEffect(()=>{let active=true
  fetch('/api/live-test/register',{cache:'no-store'}).then(r=>r.json()).then(data=>{
   if(!active)return
   if(data.adminBlocked){setStatus({loading:false,isOpen:false,startAt:data.startAt,serverNow:data.serverNow,isScheduled:Boolean(data.isScheduled),blocked:false,adminBlocked:true,test:data.test,durationMinutes:data.durationMinutes});return}
   if(data.blocked){setStatus({loading:false,isOpen:false,startAt:data.startAt,serverNow:data.serverNow,isScheduled:Boolean(data.isScheduled),blocked:true,adminBlocked:false,test:data.test,durationMinutes:data.durationMinutes});return}
   if(data.registered){router.replace('/live-test/instructions');return}
   setStatus({loading:false,isOpen:Boolean(data.isOpen),startAt:data.startAt,serverNow:data.serverNow,isScheduled:Boolean(data.isScheduled),blocked:false,adminBlocked:false,test:data.test})
  }).catch(()=>{if(active){setStatus({loading:false,isOpen:false,startAt:null});setError('Registration status load nahi hua. Page reload karein.')}})
  return()=>{active=false}
 },[router])
 async function submit(event){
  event.preventDefault();if(submitting)return
  setSubmitting(true);setError('')
  try{
   const districtValue=district==='Other'?otherDistrict.trim():district
   const response=await fetch('/api/live-test/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,mobile,city,age:Number(age),state,district:districtValue})})
   const result=await response.json().catch(()=>({}))
   if(!response.ok||!result.ok)throw new Error(result.error||'Registration failed.')
   try{localStorage.setItem('sb_live_test_registered_'+result.startAt,'1')}catch{}
   router.replace('/live-test/instructions')
  }catch(e){setError(e.message||'Registration failed.');setSubmitting(false)}
 }
 return <div className="page-wrapper"><Navbar/><main style={{flex:1,maxWidth:560,width:'100%',margin:'0 auto',padding:'32px 16px'}}>
  <section style={{background:'#fff',border:'1px solid #dbe3ef',borderRadius:14,padding:22}}>
   <h1 style={{color:'#172f68',fontSize:'1.5rem',fontWeight:900,marginBottom:8}}>Live Test Registration</h1>
   <p style={{color:'#64748b',fontSize:13,marginBottom:18}}>Live Test join karne ke liye pehle registration karein.</p>{status.test&&<div style={{background:'#f8fafc',border:'1px solid #e2e8f0',borderRadius:10,padding:12,marginBottom:14}}><strong style={{color:'#172f68'}}>{status.test.title}</strong>{status.test.exam_name&&<p style={{fontSize:12,color:'#64748b',marginTop:3}}>{status.test.exam_name}</p>}<p style={{fontSize:12,color:'#64748b',marginTop:3}}>{status.test.total_questions} questions · {status.durationMinutes||'—'} minutes · {(status.test.languages||['en']).join(' + ')}</p></div>}
   {status.isScheduled&&status.startAt&&<LiveTestCountdown startAt={status.startAt} serverNow={status.serverNow}/>}
   {status.loading?<p role="status">Checking registration...</p>:status.adminBlocked?
    <div role="alert" style={{background:'#fef2f2',border:'1px solid #fecaca',color:'#991b1b',borderRadius:10,padding:14}}><strong>Admin Registration Not Allowed</strong><p style={{marginTop:6,fontSize:13}}>Admin accounts cannot register for or enter the Live Test. Use a separate student account.</p></div>:status.blocked?
    <div role="alert" style={{background:'#fef2f2',border:'1px solid #fecaca',color:'#991b1b',borderRadius:10,padding:14}}><strong>Registration Blocked</strong><p style={{marginTop:6,fontSize:13}}>This registration has been blocked. Please contact the administrator.</p></div>:!status.isOpen?
    <div role="status" style={{background:'#fff7ed',border:'1px solid #fed7aa',color:'#9a3412',borderRadius:10,padding:14}}><strong>Registration Closed</strong><p style={{marginTop:6,fontSize:13}}>Registration test start hone se pehle hi band ho jata hai.</p></div>:
    <form onSubmit={submit} style={{display:'grid',gap:14}}>
     <label style={{display:'grid',gap:6,color:'#1e293b',fontSize:13,fontWeight:700}}>Name
      <input required minLength={2} maxLength={100} autoComplete="name" value={name} onChange={e=>setName(e.target.value)} style={{width:'100%',minHeight:46,padding:'10px 12px',border:'1px solid #cbd5e1',borderRadius:8,color:'#172f68'}}/>
     </label>
     <label style={{display:'grid',gap:6,color:'#1e293b',fontSize:13,fontWeight:700}}>Mobile Number
      <input required type="tel" inputMode="numeric" autoComplete="tel" maxLength={14} value={mobile} onChange={e=>setMobile(e.target.value)} placeholder="10-digit mobile number" style={{width:'100%',minHeight:46,padding:'10px 12px',border:'1px solid #cbd5e1',borderRadius:8,color:'#172f68'}}/>
     </label>
     <label style={{display:'grid',gap:6,color:'#1e293b',fontSize:13,fontWeight:700}}>City
      <input required minLength={2} maxLength={100} autoComplete="address-level2" value={city} onChange={e=>setCity(e.target.value)} placeholder="Enter your city" style={{width:'100%',minHeight:46,padding:'10px 12px',border:'1px solid #cbd5e1',borderRadius:8,color:'#172f68'}}/>
     </label>
     <StateDistrictFields state={state} district={district} otherDistrict={otherDistrict} onStateChange={value=>{setState(value);setDistrict('');setOtherDistrict('')}} onDistrictChange={setDistrict} onOtherDistrictChange={setOtherDistrict} />
     <label style={{display:'grid',gap:6,color:'#1e293b',fontSize:13,fontWeight:700}}>Age
      <select required value={age} onChange={e=>setAge(e.target.value)} style={{width:'100%',minHeight:46,padding:'10px 12px',border:'1px solid #cbd5e1',borderRadius:8,background:'#fff',color:'#172f68'}}>
       <option value="">Select age</option>
       {Array.from({length:105},(_,index)=>16+index).map(value=><option key={value} value={value}>{value}</option>)}
      </select>
     </label>
     <p style={{color:'#475569',fontSize:13}}>We will notify you 10 minutes before live test starts.</p>
     {error&&<p role="alert" style={{color:'#b91c1c',fontSize:13}}>{error}</p>}
     <button type="submit" disabled={submitting} className="btn-primary" style={{minHeight:48,opacity:submitting?0.65:1}}>{submitting?'Submitting...':'Submit Registration'}</button>
    </form>}
   {!status.loading&&status.isOpen&&status.startAt&&<p style={{color:'#64748b',fontSize:12,marginTop:14}}>Scheduled start: {new Date(status.startAt).toLocaleString()}</p>}
   {error&&!status.isOpen&&<p role="alert" style={{color:'#b91c1c',fontSize:13,marginTop:12}}>{error}</p>}
  </section></main><Footer/></div>
}
