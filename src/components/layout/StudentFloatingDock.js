'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

const items = [
  { href: '/dashboard', label: 'Home', icon: <><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" /></> },
  { href: '/dashboard/mock-test', label: 'Mock', icon: <><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M8 8h8M8 12h8M8 16h5" /></> },
  { href: '/dashboard/pyp', label: 'PYQ', icon: <><path d="M6 3h9l4 4v14H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" /><path d="M14 3v5h5M8 12h8M8 16h8" /></> },
  { href: '/live-test', label: 'Live', icon: <><circle cx="12" cy="12" r="9" /><path d="M10 8v8l6-4z" /></> },
]

export default function StudentFloatingDock() {
  const pathname = usePathname()
  const inActiveTest = pathname === '/live-test/attempt' ||
    /^\/dashboard\/mock-test\/[^/]+$/.test(pathname) && pathname !== '/dashboard/mock-test/instructions' ||
    /^\/dashboard\/pyp\/[^/]+\/practice$/.test(pathname)
  useEffect(() => {
    document.body.classList.add('sb-student-experience')
    return () => document.body.classList.remove('sb-student-experience')
  }, [])
  if (inActiveTest) return null

  return (
    <nav className="sb-student-dock" aria-label="Student navigation">
      {items.map(item => {
        const active = item.href === '/dashboard'
          ? pathname === '/dashboard' || pathname.startsWith('/dashboard/attempts')
          : pathname === item.href || pathname.startsWith(item.href + '/')
        return (
          <Link key={item.href} href={item.href} className={active ? 'sb-dock-link is-active' : 'sb-dock-link'} aria-current={active ? 'page' : undefined} aria-label={item.label} title={item.label}>
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{item.icon}</svg>
            <span>{item.label}</span>
          </Link>
        )
      })}
    </nav>
  )
}
