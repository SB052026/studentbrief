'use client'

import { useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

const links = [
  { href: '/admin', label: '📊 Dashboard' },
  { href: '/admin/categories', label: '📁 Categories' },
  { href: '/admin/jobs', label: '💼 Jobs' },
  { href: '/admin/results', label: '📋 Results' },
  { href: '/admin/answerkeys', label: '📝 Answer Keys' },
  { href: '/admin/admitcards', label: '🎫 Admit Cards' },
  { href: '/admin/mock-test', label: '🧪 Mock Test' },
  { href: '/admin/mock-categories', label: '📁 Mock Categories' },
  { href: '/admin/pyp', label: '📄 PYP' },
  { href: '/admin/syllabus', label: '📚 Syllabus' },
  { href: '/admin/subjects', label: '🎯 Subject Mock' },
  { href: '/admin/analytics', label: '📊 Analytics' },
  { href: '/admin/contacts', label: '📞 Contacts' },
  { href: '/admin/faqs', label: '❓ FAQs' },
  { href: '/admin/careers', label: '🚀 Careers' },
  { href: '/admin/articles', label: '📰 Articles' },
  { href: '/admin/settings', label: '⚙️ Settings' },
]

export default function AdminLayout({ children }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [loggingOut, setLoggingOut] = useState(false)
  const [logoutError, setLogoutError] = useState('')
  const pathname = usePathname()

  async function handleLogout() {
    if (loggingOut) return
    setLoggingOut(true)
    setLogoutError('')
    try {
      const supabase = createClient()
      // Local scope clears this browser session immediately and does not sign out other devices.
      const signOutRequest = supabase.auth.signOut({ scope: 'local' })
      const timeout = new Promise(resolve => setTimeout(() => resolve({ timedOut: true }), 7000))
      const result = await Promise.race([signOutRequest, timeout])
      if (result?.error) console.error('Admin local sign-out:', result.error.message)
      if (result?.timedOut) console.warn('Admin local sign-out server acknowledgement timed out.')
    } catch (error) {
      console.error('Admin sign-out failed:', error)
    } finally {
      // Full navigation ensures the middleware sees the cleared auth cookies.
      window.location.replace('/sb-control-7f3c9a2e?logged_out=1')
    }
  }

  return (
    <div style={{ minHeight: '100vh', fontFamily: 'Poppins, sans-serif', display: 'flex', flexDirection: 'column' }}>
      <nav style={{ background: '#172f68', padding: '0 1rem', height: '56px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', position: 'sticky', top: 0, zIndex: 50, flexShrink: 0 }}>
        <Link href="/admin" style={{ textDecoration: 'none' }}>
          <span style={{ fontSize: '1.2rem', fontWeight: 900, color: 'white' }}>Student<span style={{ color: '#f97316' }}>Brief</span><span style={{ fontSize: '0.7rem', background: 'rgba(249,115,22,0.2)', color: '#fdba74', padding: '2px 8px', borderRadius: '9999px', marginLeft: '8px' }}>Admin</span></span>
        </Link>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <button onClick={handleLogout} disabled={loggingOut} style={{ background: 'rgba(239,68,68,0.15)', border: '1px solid rgba(239,68,68,0.35)', color: '#fecaca', padding: '6px 12px', borderRadius: '8px', cursor: loggingOut ? 'wait' : 'pointer', fontSize: '0.75rem', fontWeight: 700 }}>
            {loggingOut ? 'Signing out…' : '🚪 Logout'}
          </button>
          <button aria-label="Toggle navigation" aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)} style={{ background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.2)', color: 'white', width: '38px', height: '38px', borderRadius: '10px', cursor: 'pointer', fontSize: '1.1rem' }}>
            {menuOpen ? '✕' : '☰'}
          </button>
        </div>
      </nav>
      {logoutError && <p role="alert" style={{ padding: '8px 16px', color: '#991b1b', background: '#fee2e2' }}>{logoutError}</p>}
      {menuOpen && <div style={{ background: '#172f68', padding: '0.75rem 1rem', display: 'flex', flexDirection: 'column', gap: '0.25rem', position: 'fixed', top: '56px', left: 0, right: 0, zIndex: 999, maxHeight: '80vh', overflowY: 'auto' }}>
        {links.map(link => <Link key={link.href} href={link.href} onClick={() => setMenuOpen(false)} style={{ color: pathname === link.href ? '#fdba74' : 'white', textDecoration: 'none', fontSize: '0.9rem', padding: '10px 12px', borderRadius: '8px' }}>{link.label}</Link>)}
      </div>}
      <div style={{ display: 'flex', flex: 1 }}>
        <aside className="admin-sidebar" style={{ width: '220px', background: 'white', borderRight: '1px solid #e2e8f0', flexDirection: 'column', position: 'sticky', top: '56px', height: 'calc(100vh - 56px)', overflowY: 'auto' }}>
          {links.map(link => <Link key={link.href} href={link.href} style={{ color: pathname === link.href ? '#1a3c8f' : '#64748b', textDecoration: 'none', fontSize: '0.85rem', fontWeight: pathname === link.href ? 700 : 500, padding: '12px 16px', borderRight: pathname === link.href ? '3px solid #1a3c8f' : '3px solid transparent', background: pathname === link.href ? '#dbeafe' : 'transparent' }}>{link.label}</Link>)}
        </aside>
        <main style={{ flex: 1, padding: '1.5rem 1rem', background: '#f8fafc', minHeight: 'calc(100vh - 56px)', overflowX: 'hidden' }}>{children}</main>
      </div>
      <style>{`@media (min-width: 768px) { .admin-sidebar { display: flex !important; } }`}</style>
    </div>
  )
}
