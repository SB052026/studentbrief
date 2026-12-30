import { createHash, randomBytes } from 'node:crypto'
import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import { createClient as createSupabaseClient } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/server'
import { isAdminIdentity } from '@/lib/auth/admin'

export const runtime='nodejs'
export const dynamic='force-dynamic'
const COOKIE_NAME='sb_live_test_admission'
export async function POST(){
 const supabase=await createClient()
 const {data:{user},error:authError}=await supabase.auth.getUser()
 if(!authError&&isAdminIdentity(user))return NextResponse.json({ok:false,error:'Admin accounts cannot enter the Live Test waiting room.'},{status:403})
 const {data:schedule,error}=await supabase.from('live_test_schedule').select('id,start_at,duration_minutes,is_enabled').eq('id',1).maybeSingle()
 if(error||!schedule||!schedule.is_enabled)return NextResponse.json({ok:false,error:'Live Test is not scheduled yet.'},{status:503})
 const startAt=new Date(schedule.start_at).getTime(),durationMinutes=Number(schedule.duration_minutes),endAt=startAt+durationMinutes*60000,now=Date.now()
 if(!Number.isFinite(startAt)||!Number.isInteger(durationMinutes)||durationMinutes<1||now>=startAt)return NextResponse.json({ok:false,error:'Waiting-room entry is closed.'},{status:409})
 const cookieStore=await cookies(),registrationToken=cookieStore.get('sb_live_test_registration')?.value
 if(!registrationToken)return NextResponse.json({ok:false,error:'Live Test registration required.'},{status:403})
 const registrationHash=createHash('sha256').update(registrationToken).digest('hex')
 const registrationClient=createSupabaseClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,{
  auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{headers:{'x-live-test-registration-hash':registrationHash}}
 })
 const {data:registration,error:registrationError}=await registrationClient.from('live_test_registrations').select('id')
  .eq('device_token_hash',registrationHash).eq('test_start_at',schedule.start_at).maybeSingle()
 if(registrationError||!registration)return NextResponse.json({ok:false,error:'Valid Live Test registration required.'},{status:403})
 const token=randomBytes(32).toString('base64url'),tokenHash=createHash('sha256').update(token).digest('hex')
 const {error:insertError}=await supabase.from('live_test_admissions').insert({token_hash:tokenHash,expires_at:new Date(endAt).toISOString()})
 if(insertError)return NextResponse.json({ok:false,error:'Secure waiting-room entry could not be created.'},{status:503})
 const response=NextResponse.json({ok:true,startAt,endAt,serverNow:now})
 response.cookies.set(COOKIE_NAME,token,{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'lax',path:'/',expires:new Date(endAt),maxAge:Math.max(1,Math.ceil((endAt-now)/1000))})
 return response
}
