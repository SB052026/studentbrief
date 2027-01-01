import { createHash, randomBytes } from 'node:crypto'
import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import { createClient as createSupabaseClient } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/server'
import { isAdminIdentity } from '@/lib/auth/admin'
import indiaLocations from '@/data/india-states-districts.json'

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
 let test=null
 const serviceKey=process.env.SUPABASE_SERVICE_ROLE_KEY
 if(schedule?.start_at&&serviceKey){
  const service=createSupabaseClient(process.env.NEXT_PUBLIC_SUPABASE_URL,serviceKey,{auth:{persistSession:false,autoRefreshToken:false}})
  const {data}=await service.from('live_tests').select('id,title,exam_name,total_questions,languages,instructions,instructions_locked')
   .eq('test_date',schedule.start_at).eq('status','upcoming').maybeSingle()
  test=data||null
 }
 const {data:{user},error:authError}=await supabase.auth.getUser()
 if(!authError&&isAdminIdentity(user))return NextResponse.json({ok:true,adminBlocked:true,registered:false,startAt:schedule?.start_at||null,durationMinutes:null,isOpen:false,isScheduled:Boolean(schedule?.is_enabled),serverNow:Date.now(),test},{headers:{'Cache-Control':'no-store'}})
 const startAt=schedule?.start_at||null,startMs=startAt?new Date(startAt).getTime():NaN,now=Date.now()
 const rawDuration=Number(schedule?.duration_minutes)
 const durationMinutes=Number.isInteger(rawDuration)&&rawDuration>=1&&rawDuration<=600?rawDuration:null
 const cookieStore=await cookies(),token=cookieStore.get(COOKIE_NAME)?.value
 let registered=false
 if(token&&Number.isFinite(startMs)){
  const {tokenHash,client}=registrationClient(token)
  const {data}=await client.from('live_test_registrations').select('id,is_blocked').eq('device_token_hash',tokenHash).eq('test_start_at',startAt).maybeSingle()
  registered=Boolean(data && !data.is_blocked)
  if(data?.is_blocked)return NextResponse.json({ok:true,blocked:true,registered:false,startAt,durationMinutes,isOpen:Boolean(schedule?.is_enabled&&test&&Number.isFinite(startMs)&&now<startMs),isScheduled:Boolean(schedule?.is_enabled&&Number.isFinite(startMs)),serverNow:now,test},{headers:{'Cache-Control':'no-store'}})
 }
 return NextResponse.json({ok:true,registered,startAt,durationMinutes,isOpen:Boolean(schedule?.is_enabled&&Number.isFinite(startMs)&&now<startMs),isScheduled:Boolean(schedule?.is_enabled&&Number.isFinite(startMs)),serverNow:now,test},{headers:{'Cache-Control':'no-store'}})
}
export async function POST(request){
 let body
 try{body=await request.json()}catch{return NextResponse.json({ok:false,error:'Invalid request.'},{status:400})}
 const name=String(body?.name||'').trim().replace(/\s+/g,' ')
 const mobile=normalizeMobile(body?.mobile)
 const age=Number(body?.age)
 const city=String(body?.city||'').trim().replace(/\s+/g,' ')
 const state=String(body?.state||'').trim()
 const district=String(body?.district||'').trim().replace(/\s+/g,' ')
 if(name.length<2||name.length>100)return NextResponse.json({ok:false,error:'Name 2 se 100 characters ke beech hona chahiye.'},{status:400})
 if(!mobile)return NextResponse.json({ok:false,error:'Valid 10-digit Indian mobile number enter karein.'},{status:400})
 if(!Number.isInteger(age)||age<16||age>120)return NextResponse.json({ok:false,error:'Select a valid age.'},{status:400})
 if(city.length<2||city.length>100)return NextResponse.json({ok:false,error:'Enter a valid city (2 to 100 characters).'}, {status:400})
 const selectedState=indiaLocations.states.find((item)=>item.name===state)
 if(!selectedState)return NextResponse.json({ok:false,error:'Select a valid Indian State / UT.'},{status:400})
 if(district.length<2||district.length>100||district.toLowerCase()==='other')return NextResponse.json({ok:false,error:'Enter a valid district name.'},{status:400})

 const origin=request.headers.get('origin')
 if(!origin||origin!==new URL(request.url).origin)return NextResponse.json({ok:false,error:'Invalid request origin.'},{status:403})
 const sessionClient=await createClient()
 const {data:{user},error:authError}=await sessionClient.auth.getUser()
 if(!authError&&isAdminIdentity(user))return NextResponse.json({ok:false,error:'Admin accounts cannot register for Live Test.'},{status:403})

 const supabaseUrl=process.env.NEXT_PUBLIC_SUPABASE_URL
 const serviceRoleKey=process.env.SUPABASE_SERVICE_ROLE_KEY
 if(!supabaseUrl||!serviceRoleKey)return NextResponse.json({ok:false,error:'Registration service temporarily unavailable.'},{status:503})
 const serviceClient=createSupabaseClient(supabaseUrl,serviceRoleKey,{
  auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}
 })

 const scheduleClient=await createClient()
 const {data:schedule,error:scheduleError}=await scheduleClient.from('live_test_schedule')
  .select('start_at,duration_minutes,is_enabled').eq('id',1).maybeSingle()
 const startAt=schedule?.start_at,startMs=startAt?new Date(startAt).getTime():NaN
 const duration=Number(schedule?.duration_minutes),now=Date.now()
 const {data:scheduledTest,error:scheduledTestError}=await serviceClient.from('live_tests').select('id')
  .eq('test_date',startAt).eq('status','upcoming').maybeSingle()
 if(scheduledTestError||!scheduledTest)return NextResponse.json({ok:false,error:'No published Live Test is linked to this schedule.'},{status:409})
 if(scheduleError||!schedule?.is_enabled||!Number.isFinite(startMs)||now>=startMs||!Number.isInteger(duration)||duration<1||duration>600)
  return NextResponse.json({ok:false,error:'Registration closed. Test start hone se pehle hi registration ho sakta hai.'},{status:409})

 const {data:blockedRegistration,error:blockedCheckError}=await serviceClient.from('live_test_registrations')
  .select('id').eq('mobile',mobile).eq('is_blocked',true).limit(1).maybeSingle()
 if(blockedCheckError)return NextResponse.json({ok:false,error:'Registration service temporarily unavailable.'},{status:503})
 if(blockedRegistration)return NextResponse.json({ok:false,error:'This registration is blocked. Please contact the administrator.'},{status:403})

 const clientIp=request.headers.get('x-real-ip')?.trim()||request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()||''
 if(!clientIp||clientIp.length>64||/[\s,]/.test(clientIp))
  return NextResponse.json({ok:false,error:'Request source could not be verified.'},{status:400})
 const ipHash=createHash('sha256').update(clientIp).digest('hex')
 const {data:rateAllowed,error:rateError}=await serviceClient.rpc('consume_public_event_rate_limit',{
  p_ip_hash:ipHash,p_action:'live_test_registration'
 })
 if(rateError)return NextResponse.json({ok:false,error:'Registration service temporarily unavailable.'},{status:503})
 if(rateAllowed!==true)return NextResponse.json({ok:false,error:'Bahut saare requests aaye hain. Thodi der baad dobara try karein.'},{status:429})

 const token=randomBytes(32).toString('base64url')
 const tokenHash=createHash('sha256').update(token).digest('hex')
 const {error:insertError}=await serviceClient.from('live_test_registrations').insert({
  name,mobile,city,age,state,district,age_verified:true,test_start_at:startAt,device_token_hash:tokenHash
 })
 if(insertError){
  if(insertError.code==='23505')return NextResponse.json({ok:false,error:'Is mobile number se is Live Test ke liye registration pehle se hai.'},{status:409})
  return NextResponse.json({ok:false,error:'Registration save nahi ho paya. Dobara try karein.'},{status:503})
 }

 const endAt=startMs+duration*60000
 const response=NextResponse.json({ok:true,startAt})
 response.cookies.set(COOKIE_NAME,token,{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'lax',path:'/',expires:new Date(endAt + 7 * 86400000),maxAge:7 * 86400})
 response.headers.set('Cache-Control','no-store')
 return response
}
