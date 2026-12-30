import { Suspense } from 'react'
import LiveTestAttemptClient from '@/components/LiveTestAttemptClient'

export const dynamic = 'force-dynamic'
export default function LiveTestAttemptPage() {
  return <Suspense fallback={<main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}>Loading Live Test…</main>}><LiveTestAttemptClient /></Suspense>
}
