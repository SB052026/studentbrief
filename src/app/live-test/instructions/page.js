import { createHash } from 'node:crypto'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient as createSupabaseClient } from '@supabase/supabase-js'
import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import { LiveTestInstructionsClient, BlockedLiveTestNotice } from '@/components/LiveTestScheduleClient'
import { createClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'
export default async function LiveTestInstructionsPage() {
  const supabase = await createClient()
  const { data: schedule } = await supabase.from('live_test_schedule').select('start_at,duration_minutes,is_enabled').eq('id', 1).maybeSingle()
  const store = await cookies()
  const token = store.get('sb_live_test_registration')?.value
  const tokenHash = token ? createHash('sha256').update(token).digest('hex') : null
  const registrationClient = tokenHash ? createSupabaseClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { headers: { 'x-live-test-registration-hash': tokenHash } },
  }) : null
  const { data: registration } = registrationClient && schedule?.start_at
    ? await registrationClient.from('live_test_registrations').select('id').eq('device_token_hash', tokenHash).eq('test_start_at', schedule.start_at).maybeSingle()
    : { data: null }
  if (!registration) redirect('/live-test')

  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  const admin = serviceKey ? createSupabaseClient(process.env.NEXT_PUBLIC_SUPABASE_URL, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } }) : null
  const { data: test } = admin && schedule?.start_at
    ? await admin.from('live_tests').select('id,title,exam_name,total_questions,languages,instructions,instructions_locked').eq('test_date', schedule.start_at).eq('status', 'upcoming').maybeSingle()
    : { data: null }
  const startAt = schedule ? new Date(schedule.start_at).getTime() : NaN
  const now = Date.now()
  let content
  if (!schedule || !schedule.is_enabled || !Number.isFinite(startAt) || !test) content = <section style={{ background: '#fff', border: '1px solid #dbe3ef', borderRadius: 14, padding: 22 }}><h1 style={{ color: '#172f68', fontWeight: 900 }}>Live Test is not scheduled yet.</h1></section>
  else if (now >= startAt && now < startAt + Number(schedule.duration_minutes) * 60000) redirect('/live-test/attempt')
  else if (now >= startAt) content = <BlockedLiveTestNotice />
  else content = <LiveTestInstructionsClient schedule={schedule} test={test} />
  return <div className="page-wrapper"><Navbar /><main style={{ flex: 1, maxWidth: 620, width: '100%', margin: '0 auto', padding: '32px 16px' }}>{content}</main><Footer /></div>
}
