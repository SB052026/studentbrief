import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import { createClient } from '@/lib/supabase/server'
import { LiveTestInstructionsClient, BlockedLiveTestNotice } from '@/components/LiveTestScheduleClient'

export const dynamic = 'force-dynamic'

export default async function LiveTestInstructionsPage() {
  const supabase = await createClient()
  const { data: schedule } = await supabase
    .from('live_test_schedule')
    .select('start_at,duration_minutes,is_enabled')
    .eq('id', 1)
    .maybeSingle()

  const startAt = schedule ? new Date(schedule.start_at).getTime() : NaN
  const now = Date.now()

  let content
  if (!schedule || !schedule.is_enabled || !Number.isFinite(startAt)) {
    content = <section style={{ background: '#fff', border: '1px solid #dbe3ef', borderRadius: 14, padding: 22 }}><h1 style={{ color: '#172f68', fontWeight: 900 }}>Live Test is not scheduled yet.</h1></section>
  } else if (now >= startAt) {
    content = <BlockedLiveTestNotice />
  } else {
    content = <LiveTestInstructionsClient schedule={schedule} />
  }

  return (
    <div className="page-wrapper">
      <Navbar />
      <main style={{ flex: 1, maxWidth: 560, width: '100%', margin: '0 auto', padding: '32px 16px' }}>
        {content}
      </main>
      <Footer />
    </div>
  )
}
