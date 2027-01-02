'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import Icon from '@/components/ui/Icon'

const items = [
  { href: '/dashboard', label: 'Home', icon: 'home' },
  { href: '/dashboard/mock-test', label: 'Mock', icon: 'book' },
  { href: '/dashboard/pyp', label: 'PYQ', icon: 'file' },
  { href: '/live-test', label: 'Live', icon: 'play' },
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
            <Icon name={item.icon} size={20} />
            <span>{item.label}</span>
          </Link>
        )
      })}
    </nav>
  )
}
