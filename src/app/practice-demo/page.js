import { createHash } from 'node:crypto'
import { cookies } from 'next/headers'
import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import { createClient } from '@/lib/supabase/server'
import { LiveTestWaitingClient, BlockedLiveTestNotice } from '@/components/LiveTestScheduleClient'
import PracticeDemoClient from './PracticeDemoClient'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export default async function PracticeDemoPage({ searchParams }) {
  const resolvedSearchParams = await searchParams
  const language = resolvedSearchParams?.language === 'hi' ? 'hi' : 'en'
  const supabase = await createClient()
  const { data: schedule } = await supabase
    .from('live_test_schedule')
    .select('start_at,duration_minutes,is_enabled')
    .eq('id', 1)
    .maybeSingle()

  if (!schedule || !schedule.is_enabled) {
    return (
      <div className="page-wrapper">
        <Navbar />
        <main style={{ flex: 1, maxWidth: 760, width: '100%', margin: '0 auto', padding: '32px 16px' }}>
          <section role="status" style={{ background: '#fff', border: '1px solid #dbe3ef', borderRadius: 14, padding: 22 }}>
            <h1 style={{ color: '#172f68', fontWeight: 900 }}>Live Test is not scheduled yet.</h1>
          </section>
        </main>
        <Footer />
      </div>
    )
  }

  const startAt = new Date(schedule.start_at).getTime()
  const durationMinutes = Number(schedule.duration_minutes)
  const endAt = startAt + durationMinutes * 60 * 1000
  const now = Date.now()

  if (now < startAt) {
    return (
      <div className="page-wrapper">
        <Navbar />
        <main style={{ flex: 1, maxWidth: 760, width: '100%', margin: '0 auto', padding: '32px 16px' }}>
          <LiveTestWaitingClient schedule={schedule} language={language} />
        </main>
        <Footer />
      </div>
    )
  }

  if (now >= endAt) {
    return (
      <div className="page-wrapper">
        <Navbar />
        <main style={{ flex: 1, maxWidth: 760, width: '100%', margin: '0 auto', padding: '32px 16px' }}>
          <section role="status" style={{ background: '#fff', border: '1px solid #dbe3ef', borderRadius: 14, padding: 22 }}>
            <h1 style={{ color: '#172f68', fontWeight: 900 }}>Live Test has ended.</h1>
          </section>
        </main>
        <Footer />
      </div>
    )
  }

  const cookieStore = await cookies()
  const token = cookieStore.get('sb_live_test_admission')?.value
  const tokenHash = token ? createHash('sha256').update(token).digest('hex') : null
  const { data: admitted, error: admissionError } = tokenHash
    ? await supabase.rpc('verify_live_test_admission', { p_token_hash: tokenHash })
    : { data: false, error: null }

  if (admissionError || admitted !== true) {
    return (
      <div className="page-wrapper">
        <Navbar />
        <main style={{ flex: 1, maxWidth: 760, width: '100%', margin: '0 auto', padding: '32px 16px' }}>
          <BlockedLiveTestNotice />
        </main>
        <Footer />
      </div>
    )
  }

  return <PracticeDemoClient initialLanguage={language} endAt={endAt} />
}
