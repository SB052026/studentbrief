import { createHash, randomBytes } from 'node:crypto'
import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import { createClient as createSupabaseClient } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/server'

export const runtime='nodejs'
export const dynamic='force-dynamic'
const COOKIE_NAME='sb_live_test_registration'

function registrationClient(token){
 const tokenHash=createHash('sha256').update(token).digest('hex')
 return {tokenHash,client:createSupabaseClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,{
  auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},
  global:{headers:{'x-live-test-registration-hash':tokenHash}}
 })}
}
function normalizeMobile(value){
 const digits=String(value||'').replace(/[\s()-]/g,'')
 if(/^[6-9]\d{9}$/.test(digits))return '+91'+digits
 return /^\+91[6-9]\d{9}$/.test(digits)?digits:null
}
export async function GET(){
 const supabase=await createClient()
 const {data:schedule,error}=await supabase.from('live_test_schedule').select('start_at,duration_minutes,is_enabled').eq('id',1).maybeSingle()
 if(error)return NextResponse.json({ok:false,error:'Live Test schedule load nahi hua.'},{status:503})
 const startAt=schedule?.start_at||null,startMs=startAt?new Date(startAt).getTime():NaN,now=Date.now()
 const cookieStore=await cookies(),token=cookieStore.get(COOKIE_NAME)?.value
 let registered=false
 if(token&&Number.isFinite(startMs)){
  const {tokenHash,client}=registrationClient(token)
  const {data}=await client.from('live_test_registrations').select('id').eq('device_token_hash',tokenHash).eq('test_start_at',startAt).maybeSingle()
  registered=Boolean(data)
 }
 return NextResponse.json({ok:true,registered,startAt,isOpen:Boolean(schedule?.is_enabled&&Number.isFinite(startMs)&&now<startMs),serverNow:now},{headers:{'Cache-Control':'no-store'}})
}
export async function POST(request){
 let body
 try{body=await request.json()}catch{return NextResponse.json({ok:false,error:'Invalid request.'},{status:400})}
 const name=String(body?.name||'').trim().replace(/\s+/g,' '),mobile=normalizeMobile(body?.mobile)
 if(name.length<2||name.length>100)return NextResponse.json({ok:false,error:'Name 2 se 100 characters ke beech hona chahiye.'},{status:400})
 if(!mobile)return NextResponse.json({ok:false,error:'Valid 10-digit Indian mobile number enter karein.'},{status:400})
 if(body?.ageVerified!==true)return NextResponse.json({ok:false,error:'Age requirement confirm karna zaroori hai.'},{status:400})
 const supabase=await createClient()
 const {data:schedule,error}=await supabase.from('live_test_schedule').select('start_at,duration_minutes,is_enabled').eq('id',1).maybeSingle()
 const startAt=schedule?.start_at,startMs=startAt?new Date(startAt).getTime():NaN,duration=Number(schedule?.duration_minutes),now=Date.now()
 if(error||!schedule?.is_enabled||!Number.isFinite(startMs)||now>=startMs||!Number.isInteger(duration)||duration<1||duration>600)
  return NextResponse.json({ok:false,error:'Registration closed. Test start hone se pehle hi registration ho sakta hai.'},{status:409})
 const token=randomBytes(32).toString('base64url'),tokenHash=createHash('sha256').update(token).digest('hex')
 const supabaseUrl=process.env.NEXT_PUBLIC_SUPABASE_URL,anonKey=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
 const origin=request.headers.get('origin')||new URL(request.url).origin
 const clientIp=request.headers.get('x-real-ip')||request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()||''
 let registrationResponse
 try{
  registrationResponse=await fetch(supabaseUrl+'/functions/v1/contact-submit',{
   method:'POST',
   headers:{apikey:anonKey,Authorization:'Bearer '+anonKey,'Content-Type':'application/json',Origin:origin,'cf-connecting-ip':clientIp},
   body:JSON.stringify({type:'live_test_registration',name,mobile,age_verified:true,test_start_at:startAt,device_token_hash:tokenHash})
  })
 }catch{return NextResponse.json({ok:false,error:'Registration service temporarily unavailable.'},{status:503})}
 const result=await registrationResponse.json().catch(()=>({}))
 if(!registrationResponse.ok)return NextResponse.json({ok:false,error:result.error||'Registration save nahi ho paya.'},{status:registrationResponse.status})
 const endAt=startMs+duration*60000,response=NextResponse.json({ok:true,startAt})
 response.cookies.set(COOKIE_NAME,token,{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'lax',path:'/',expires:new Date(endAt),maxAge:Math.max(1,Math.ceil((endAt-now)/1000))})
 response.headers.set('Cache-Control','no-store')
 return response
}
