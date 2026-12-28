'use client'
import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'

function getParentPath(pathname, searchParams) {
  const path = String(pathname || '/').split('?')[0].replace(/\/+$/, '') || '/'
  if (path === '/') return null
  if (path === '/test-instructions') return null
  if (path === '/practice-demo') return '/live-test'
  if (path === '/mock-test/subject-wise/hindi-separate-topics-wise' || path === '/mock-test/subject-wise/hindi-mix-all-topics') return '/mock-test'
  const practiceMatch = path.match(/^\/dashboard\/pyp\/([^/]+)\/practice$/)
  if (practiceMatch) {
    const query = searchParams?.toString()
    return `/dashboard/pyp/${practiceMatch[1]}/instructions${query ? `?${query}` : ''}`
  }
  if (/^\/dashboard\/pyp\/[^/]+\/instructions$/.test(path)) {
    const requestedBack = searchParams?.get('back')
    if (requestedBack?.startsWith('/pyqs/') && !requestedBack.startsWith('//') && !requestedBack.includes('\\')) return requestedBack
    return '/dashboard/pyp'
  }
  if (path === '/dashboard/mock-test/instructions') return '/dashboard/mock-test'
  const segments = path.split('/').filter(Boolean)
  if (segments.length <= 1) return '/'
  return `/${segments.slice(0, -1).join('/')}`
}

const parentLabels = {
  '/': 'Home', '/mock-test': 'Mock Test', '/pyqs': 'PYQs', '/live-test': 'Live Test',
  '/syllabus': 'Syllabus', '/syllabus-explorer': 'Syllabus Explorer', '/exam-categories': 'Exam Categories',
  '/jobs': 'Jobs', '/jobs-explorer': 'Latest Jobs', '/results': 'Results', '/results-explorer': 'Latest Results',
  '/admitcard': 'Admit Cards', '/admitcard-explorer': 'Latest Admit Cards',
  '/answerkey': 'Answer Keys', '/answerkey-explorer': 'Latest Answer Keys',
  '/dashboard': 'Dashboard', '/dashboard/mock-test': 'Mock Tests', '/dashboard/pyp': 'PYQs',
  '/dashboard/subject-mock': 'Subject Mock', '/admin': 'Admin Dashboard', '/sb-control-7f3c9a2e': 'Admin',
}

function getParentLabel(path) {
  if (parentLabels[path]) return parentLabels[path]
  const lastSegment = path.split('/').filter(Boolean).at(-1) || 'Home'
  if (/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(lastSegment)) return 'Previous Page'
  return decodeURIComponent(lastSegment).replace(/[-_]+/g, ' ').replace(/\b\w/g, (character) => character.toUpperCase())
}

export default function LogicalBackLink() {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const parentPath = getParentPath(pathname, searchParams)
  if (!parentPath) return null
  const label = getParentLabel(parentPath)
  return (
    <div style={{ width: '100%' }}>
      <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '5px 16px 0', boxSizing: 'border-box' }}>
        <Link href={parentPath} aria-label={`Back to ${label}`} style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '2px 0', color: '#475569', fontSize: '.76rem', fontWeight: 600, lineHeight: 1.35, textDecoration: 'none' }}>
          <span aria-hidden="true" style={{ fontSize: '.9rem', lineHeight: 1 }}>←</span>
          <span>Back to {label}</span>
        </Link>
      </div>
    </div>
  )
}
