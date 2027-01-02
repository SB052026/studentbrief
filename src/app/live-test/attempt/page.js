import { Suspense } from 'react'
import LiveTestAttemptClient from '@/components/LiveTestAttemptClient'
import StudentFloatingDock from '@/components/layout/StudentFloatingDock'
import NewtonCradle from '@/components/ui/NewtonCradle'

export const dynamic = 'force-dynamic'
export default function LiveTestAttemptPage() {
  return <><StudentFloatingDock /><Suspense fallback={<main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: '#F8F9FA' }}><NewtonCradle label="Loading Live Test" /></main>}><LiveTestAttemptClient /></Suspense></>
}
