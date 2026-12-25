'use client'
import { Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import AssessmentPageShell from '@/components/public/AssessmentPageShell'
function InstructionsContent() {
 const params = useSearchParams()
 const flow = params.get('flow') || 'Practice Test'
 const level = params.get('level') || 'easy'
 const questions = params.get('questions') || '20'
 const requestedBack = params.get('back') || '/mock-test'
 const backHref = requestedBack.startsWith('/') && !requestedBack.startsWith('//') ? requestedBack : '/mock-test'
 const start = `/practice-demo?flow=${encodeURIComponent(flow)}&level=${encodeURIComponent(level)}&questions=${encodeURIComponent(questions)}`
 return <main className="assessment-content"><header className="assessment-flow-heading"><Link className="assessment-back-link" href={backHref}>← Back</Link><h1>Test Instructions</h1><p>Review the demo test details before starting.</p><span className="assessment-demo-note">DEMO TEST · NOT AN OFFICIAL EXAM</span></header><section className="assessment-instructions"><h2>{flow}</h2><dl><div><dt>Difficulty</dt><dd>{level.toUpperCase()}</dd></div><div><dt>Requested question count</dt><dd>{questions}</dd></div><div><dt>Demo preview</dt><dd>3 sample questions</dd></div></dl><ul><li>Read each question carefully.</li><li>Select one answer for each question.</li><li>Submit the demo preview to view your sample score and explanations.</li><li>The current preview contains 3 sample questions. It does not yet provide a full-length {questions}-question paper.</li></ul><Link className="assessment-start-button" href={start}>I Understand · Start Demo Preview →</Link></section></main>
}
export default function TestInstructionsPage() { return <AssessmentPageShell><Suspense fallback={<main className="assessment-content">Loading instructions…</main>}><InstructionsContent/></Suspense></AssessmentPageShell> }
