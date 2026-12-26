'use client'
import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { inputStyle, labelStyle, pageTitle, btnPrimary, btnSecondary } from '@/lib/adminStyles'

function toLocalDateTime(value) {
 if(!value)return ''
 const date=new Date(value)
 if(Number.isNaN(date.getTime()))return ''
 return new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,16)
}
const inviteMessage='StudentBrief Live Test: Your registration is confirmed. We will notify you 10 minutes before the live test starts.'

export default function AdminLiveTestSchedulePage(){
 const [form,setForm]=useState({start_at:'',duration_minutes:'90',is_enabled:false})
 const [loading,setLoading]=useState(true),[saving,setSaving]=useState(false),[message,setMessage]=useState('')
 const [students,setStudents]=useState([]),[studentsLoading,setStudentsLoading]=useState(true),[studentsError,setStudentsError]=useState('')
 async function fetchSchedule(){
  const {data,error}=await createClient().from('live_test_schedule').select('start_at,duration_minutes,is_enabled').eq('id',1).maybeSingle()
  if(error)setMessage('Schedule load nahi hua: '+error.message)
  if(data)setForm({start_at:toLocalDateTime(data.start_at),duration_minutes:String(data.duration_minutes||90),is_enabled:Boolean(data.is_enabled)})
  setLoading(false)
 }
 async function fetchStudents(){
  setStudentsLoading(true);setStudentsError('')
  const {data,error}=await createClient().from('live_test_registrations')
   .select('id,name,mobile,age_verified,registered_at,test_start_at').order('registered_at',{ascending:false}).limit(1000)
  if(error){setStudentsError('Students list load nahi hui: '+error.message);setStudents([])}
  else setStudents(data||[])
  setStudentsLoading(false)
 }
 useEffect(()=>{fetchSchedule();fetchStudents()},[])
 async function handleSave(){
  const duration=Number.parseInt(form.duration_minutes,10),startDate=new Date(form.start_at)
  if(!form.start_at||Number.isNaN(startDate.getTime())){setMessage('Test ki start date aur time set karein.');return}
  if(!Number.isInteger(duration)||duration<1||duration>600){setMessage('Duration 1 se 600 minutes ke beech honi chahiye.');return}
  setSaving(true);setMessage('')
  const {error}=await createClient().from('live_test_schedule').upsert({id:1,start_at:startDate.toISOString(),duration_minutes:duration,is_enabled:form.is_enabled,updated_at:new Date().toISOString()},{onConflict:'id'})
  setSaving(false);setMessage(error?'Save failed: '+error.message:'Live Test schedule saved.')
  if(!error)fetchStudents()
 }
 async function copyText(value,success){
  try{await navigator.clipboard.writeText(value);setMessage(success)}
  catch{setMessage('Clipboard access nahi mila. Browser permission check karein.')}
 }
 const allNumbers=students.map(s=>s.mobile).join('\n')
 if(loading)return <div style={{padding:24,color:'#64748b'}}>Loading schedule...</div>
 return <div style={{maxWidth:900}}>
  <h1 style={pageTitle}>⏱️ Live Test Schedule</h1>
  <p style={{color:'#64748b',fontSize:13,marginBottom:18}}>Start time aur duration yahan set honge. Schedule enabled hone par students ko waiting-room countdown dikhega.</p>
  <section style={{background:'#fff',border:'1px solid #e2e8f0',borderRadius:12,padding:18,marginBottom:22}}>
   <label style={labelStyle}>Test Start Date & Time</label>
   <input style={inputStyle} type="datetime-local" step="60" value={form.start_at} onChange={e=>setForm(p=>({...p,start_at:e.target.value}))}/>
   <label style={labelStyle}>Test Duration (Minutes)</label>
   <input style={inputStyle} type="number" min="1" max="600" step="1" value={form.duration_minutes} onChange={e=>setForm(p=>({...p,duration_minutes:e.target.value}))}/>
   <label style={{display:'flex',alignItems:'center',gap:10,color:'#1e293b',fontWeight:700,fontSize:13,margin:'14px 0'}}>
    <input type="checkbox" checked={form.is_enabled} onChange={e=>setForm(p=>({...p,is_enabled:e.target.checked}))}/>Enable this Live Test schedule
   </label>
   <div style={{display:'flex',gap:10,flexWrap:'wrap'}}>
    <button onClick={handleSave} disabled={saving} style={btnPrimary}>{saving?'Saving...':'Save Schedule'}</button>
    <button onClick={fetchSchedule} disabled={saving} style={btnSecondary}>Reload</button>
   </div>
   {message&&<p role="status" style={{color:message.toLowerCase().includes('failed')||message.includes('nahi')?'#b91c1c':'#166534',fontSize:13,marginTop:14}}>{message}</p>}
  </section>
  <section style={{background:'#fff',border:'1px solid #e2e8f0',borderRadius:12,padding:18}}>
   <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:12,flexWrap:'wrap',marginBottom:14}}>
    <div><h2 style={{color:'#172f68',fontSize:18,fontWeight:900}}>Registered Live Test Students</h2><p style={{color:'#64748b',fontSize:12,marginTop:4}}>Total registrations: {students.length}</p></div>
    <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>
     <button type="button" onClick={()=>copyText(allNumbers,'All mobile numbers copied.')} disabled={!students.length} style={btnSecondary}>Copy All Numbers</button>
     <button type="button" onClick={()=>copyText(inviteMessage,'Invite message copied.')} style={btnPrimary}>Copy Invite Message</button>
     <button type="button" onClick={fetchStudents} style={btnSecondary}>Refresh List</button>
    </div>
   </div>
   {studentsLoading&&<p role="status" style={{color:'#64748b',fontSize:13}}>Loading registered students...</p>}
   {studentsError&&<p role="alert" style={{color:'#b91c1c',fontSize:13}}>{studentsError}</p>}
   {!studentsLoading&&!studentsError&&!students.length&&<p style={{color:'#64748b',fontSize:13}}>Abhi koi student registered nahi hai.</p>}
   <div style={{display:'grid',gap:10}}>
    {students.map(student=>{
     const digits=student.mobile.replace(/\D/g,'').replace(/^91/,'')
     const wa='https://wa.me/91'+digits+'?text='+encodeURIComponent(inviteMessage)
     const sms='sms:'+student.mobile+'?body='+encodeURIComponent(inviteMessage)
     return <article key={student.id} style={{border:'1px solid #e2e8f0',borderRadius:10,padding:12,display:'grid',gap:8}}>
      <div style={{display:'flex',justifyContent:'space-between',gap:10,flexWrap:'wrap'}}>
       <strong style={{color:'#172f68'}}>{student.name}</strong>
       <span style={{color:student.age_verified?'#166534':'#b91c1c',fontSize:12,fontWeight:700}}>Age verified: {student.age_verified?'Yes':'No'}</span>
      </div>
      <span style={{color:'#334155',fontSize:13}}>{student.mobile}</span>
      <span style={{color:'#64748b',fontSize:11}}>Registered: {new Date(student.registered_at).toLocaleString()}</span>
      <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>
       <a href={wa} target="_blank" rel="noreferrer" style={{...btnSecondary,textDecoration:'none',display:'inline-flex',alignItems:'center'}}>WhatsApp Invite</a>
       <a href={sms} style={{...btnSecondary,textDecoration:'none',display:'inline-flex',alignItems:'center'}}>SMS Invite</a>
       <button type="button" onClick={()=>copyText(student.mobile,'Mobile number copied.')} style={btnSecondary}>Copy Number</button>
      </div>
     </article>
    })}
   </div>
   <p style={{color:'#64748b',fontSize:12,marginTop:14}}>WhatsApp/SMS links open one student at a time. Bulk messaging is not sent automatically.</p>
  </section>
 </div>
}
