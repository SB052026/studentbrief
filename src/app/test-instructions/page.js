'use client'
import { Suspense, useState } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import AssessmentPageShell from '@/components/public/AssessmentPageShell'

const MOCK_MODES = {
 'Mock Test · Mixed All Subjects': 'Mixed All Subjects',
 'Mock Test · Hindi Mixed All Topics': 'Hindi Mixed All Topics',
 'Mock Test · Hindi · Sandhi': 'Hindi · Sandhi',
}
const QUESTION_COUNTS = [20, 40, 100]
const LEVELS = ['easy', 'moderate', 'hard']

function InstructionsContent() {
 const params = useSearchParams()
 const router = useRouter()
 const [starting, setStarting] = useState(false)
 const [startError, setStartError] = useState('')
 const flow = params.get('flow') || 'Practice Test'
 const level = (params.get('level') || 'easy').toLowerCase()
 const questions = params.get('questions') || '20'
 const questionCount = Number(questions)
 const requestedBack = params.get('back') || '/mock-test'
 const backHref = requestedBack.startsWith('/') && !requestedBack.startsWith('//') ? requestedBack : '/mock-test'
 const isMockFlow = flow.startsWith('Mock Test')
 const mode = MOCK_MODES[flow]
 const start = `/practice-demo?flow=${encodeURIComponent(flow)}&level=${encodeURIComponent(level)}&questions=${encodeURIComponent(questions)}`

 async function handleStart() {
  setStartError('')
  if (!isMockFlow) {
   router.push(start)
   return
  }
  if (!mode || !LEVELS.includes(level) || !QUESTION_COUNTS.includes(questionCount)) {
   setStartError('यह Demo Mock Test विकल्प उपलब्ध नहीं है। वापस जाकर दूसरा विकल्प चुनें।')
   return
  }
  setStarting(true)
  try {
   const title = `[DEMO] Mock Test | ${mode} | ${level[0].toUpperCase() + level.slice(1)} | ${questionCount} Questions`
   const supabase = createClient()
   const { data, error } = await supabase.from('mock_tests').select('id').eq('title', title).maybeSingle()
   if (error || !data?.id) {
    setStartError('इस Demo Test का data अभी उपलब्ध नहीं है। कृपया बाद में कोशिश करें।')
    return
   }
   router.push(`/dashboard/mock-test/${data.id}`)
  } catch {
   setStartError('Test शुरू नहीं हो पाया। Internet connection जाँचकर दोबारा कोशिश करें।')
  } finally {
   setStarting(false)
  }
 }

 return <main className="assessment-content"><header className="assessment-flow-heading"><Link className="assessment-back-link" href={backHref}>Back</Link><h1>Test Instructions</h1><p>Review the demo test details before starting.</p><span className="assessment-demo-note">DEMO TEST · NOT AN OFFICIAL EXAM</span></header><section className="assessment-instructions"><h2>{flow}</h2><dl><div><dt>Difficulty</dt><dd>{level.toUpperCase()}</dd></div><div><dt>Requested question count</dt><dd>{questions}</dd></div><div><dt>Demo questions</dt><dd>{isMockFlow && mode && QUESTION_COUNTS.includes(questionCount) ? questionCount : 3} sample questions</dd></div></dl><ul><li>Read each question carefully.</li><li>Select one answer for each question.</li><li>Submit the demo test to view your sample score.</li><li>{isMockFlow ? 'All questions and answers in this paper are dummy sample content for testing the Mock Test interface.' : `The current preview contains 3 sample questions. It does not yet provide a full-length ${questions}-question paper.`}</li></ul>{startError && <p role="alert" style={{color:'#b42318',marginTop:12}}>{startError}</p>}<button type="button" className="assessment-start-button" onClick={handleStart} disabled={starting} style={{border:0,cursor:starting ? 'wait' : 'pointer',fontFamily:'inherit'}}>{starting ? 'Starting…' : 'I Understand · Start Demo Test'}</button></section></main>
}
export default function TestInstructionsPage() { return <AssessmentPageShell><Suspense fallback={<main className="assessment-content">Loading instructions…</main>}><InstructionsContent/></Suspense></AssessmentPageShell> }
