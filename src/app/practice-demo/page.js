import { createHash } from 'node:crypto'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import { createClient } from '@/lib/supabase/server'
import { createClient as createSupabaseClient } from '@supabase/supabase-js'
import { LiveTestWaitingClient, BlockedLiveTestNotice } from '@/components/LiveTestScheduleClient'
import PracticeDemoClient from './PracticeDemoClient'

export const dynamic='force-dynamic'
export const runtime='nodejs'
export default async function PracticeDemoPage({searchParams}){
 const params=await searchParams,language=params?.language==='hi'?'hi':'en'
 const supabase=await createClient()
 const {data:schedule}=await supabase.from('live_test_schedule').select('start_at,duration_minutes,is_enabled').eq('id',1).maybeSingle()
 const cookieStore=await cookies(),registrationToken=cookieStore.get('sb_live_test_registration')?.value
 const registrationHash=registrationToken?createHash('sha256').update(registrationToken).digest('hex'):null
 const registrationClient=registrationHash?createSupabaseClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,{
  auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{headers:{'x-live-test-registration-hash':registrationHash}}
 }):null
 const {data:registration}=registrationClient&&schedule?.start_at?await registrationClient.from('live_test_registrations').select('id,is_blocked')
  .eq('device_token_hash',registrationHash).eq('test_start_at',schedule.start_at).maybeSingle():{data:null}
 if(!registration || registration.is_blocked)redirect('/live-test')
 if(!schedule||!schedule.is_enabled)return <div className="page-wrapper"><Navbar/><main style={{flex:1,maxWidth:760,width:'100%',margin:'0 auto',padding:'32px 16px'}}><section role="status" style={{background:'#fff',border:'1px solid #dbe3ef',borderRadius:14,padding:22}}><h1 style={{color:'#172f68',fontWeight:900}}>Live Test is not scheduled yet.</h1></section></main><Footer/></div>
 const startAt=new Date(schedule.start_at).getTime(),durationMinutes=Number(schedule.duration_minutes),endAt=startAt+durationMinutes*60000,now=Date.now()
 if(now<startAt)return <div className="page-wrapper"><Navbar/><main style={{flex:1,maxWidth:760,width:'100%',margin:'0 auto',padding:'32px 16px'}}><LiveTestWaitingClient schedule={schedule} language={language}/></main><Footer/></div>
 if(now>=endAt)return <div className="page-wrapper"><Navbar/><main style={{flex:1,maxWidth:760,width:'100%',margin:'0 auto',padding:'32px 16px'}}><section role="status" style={{background:'#fff',border:'1px solid #dbe3ef',borderRadius:14,padding:22}}><h1 style={{color:'#172f68',fontWeight:900}}>Live Test has ended.</h1></section></main><Footer/></div>
 const token=cookieStore.get('sb_live_test_admission')?.value,tokenHash=token?createHash('sha256').update(token).digest('hex'):null
 const admissionClient=tokenHash?createSupabaseClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,{
  auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{headers:{'x-live-test-admission-hash':tokenHash}}
 }):null
 const {data:admissionRecord,error:admissionError}=admissionClient?await admissionClient.from('live_test_admissions').select('token_hash').eq('token_hash',tokenHash).maybeSingle():{data:null,error:null}
 if(admissionError||!admissionRecord)return <div className="page-wrapper"><Navbar/><main style={{flex:1,maxWidth:760,width:'100%',margin:'0 auto',padding:'32px 16px'}}><BlockedLiveTestNotice/></main><Footer/></div>
 return <PracticeDemoClient initialLanguage={language} endAt={endAt}/>
}
