import { createHash } from 'node:crypto'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient as createSupabaseClient } from '@supabase/supabase-js'
import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import { LiveTestInstructionsClient } from '@/components/LiveTestScheduleClient'
import { createClient } from '@/lib/supabase/server'
import { isGoogleStudentIdentity, isAdminIdentity } from '@/lib/auth/admin'

export const dynamic = 'force-dynamic'
function getSessionId(accessToken) { try { return JSON.parse(Buffer.from(accessToken.split('.')[1], 'base64url').toString('utf8')).session_id || null } catch { return null } }
export default async function LiveTestInstructionsPage() {
  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  const { data: { session } } = await supabase.auth.getSession()
  const authSessionId = session?.access_token ? getSessionId(session.access_token) : null
  if (authError || !authSessionId || !isGoogleStudentIdentity(user) || !user.email_confirmed_at || isAdminIdentity(user)) redirect('/live-test')

  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  if (!serviceKey || !supabaseUrl) redirect('/live-test')
  const admin = createSupabaseClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
  const { data: schedule } = await admin.from('live_test_schedule').select('start_at,duration_minutes,is_enabled').eq('id', 1).maybeSingle()
  if (!schedule?.start_at || !schedule.is_enabled) redirect('/live-test')
  const cookieStore = await cookies()
  const registrationToken = cookieStore.get('sb_live_test_registration')?.value
  if (!registrationToken) redirect('/live-test')
  const registrationHash = createHash('sha256').update(registrationToken).digest('hex')
  const { data: registration } = await admin.from('live_test_registrations').select('id,is_blocked')
    .eq('device_token_hash', registrationHash).eq('user_id', user.id).eq('test_start_at', schedule.start_at).eq('is_blocked', false).maybeSingle()
  if (!registration) redirect('/live-test')
  const startAt = new Date(schedule.start_at).getTime()
  const now = Date.now()
  if (!Number.isFinite(startAt)) redirect('/live-test')
  if (now >= startAt - 60000) {
    const admissionToken = cookieStore.get('sb_live_test_admission')?.value
    if (!admissionToken) redirect('/live-test')
    const admissionHash = createHash('sha256').update(admissionToken).digest('hex')
    const { data: admission } = await admin.from('live_test_admissions').select('token_hash').eq('token_hash', admissionHash)
      .eq('user_id', user.id).eq('auth_session_id', authSessionId).gt('expires_at', new Date().toISOString()).maybeSingle()
    if (!admission) redirect('/live-test')
  }

  const { data: test } = await admin.from('live_tests').select('id,title,exam_name,total_questions,languages,instructions,instructions_locked')
    .eq('test_date', schedule.start_at).eq('status', 'upcoming').maybeSingle()
  let content
  if (!test) content = <section style={{ background: '#fff', border: '1px solid #dbe3ef', borderRadius: 14, padding: 22 }}><h1 style={{ color: '#212529', fontWeight: 900 }}>Live Test is not scheduled yet.</h1></section>
  else if (now >= startAt) redirect('/live-test/attempt')
  else content = <LiveTestInstructionsClient schedule={schedule} test={test} />
  return <div className="page-wrapper"><Navbar /><main style={{ flex: 1, maxWidth: 620, width: '100%', margin: '0 auto', padding: '32px 16px' }}>{content}</main><Footer /></div>
}
