'use client'

import { useEffect, useState } from 'react'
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
  const [requestError, setRequestError] = useState('')
  const pathname = usePathname()

  useEffect(() => {
    function handleSupabaseError(event) {
      setRequestError(event.detail?.message || 'Admin data load nahi ho paya.')
    }
    window.addEventListener('studentbrief:supabase-error', handleSupabaseError)
    return () => window.removeEventListener('studentbrief:supabase-error', handleSupabaseError)
  }, [])

  function handleLogout() {
    if (loggingOut) return
    setLoggingOut(true)
    // Server route clears all Supabase auth cookie chunks before redirecting.
    window.location.replace('/auth/logout')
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
      {menuOpen && <div style={{ background: '#172f68', padding: '0.75rem 1rem', display: 'flex', flexDirection: 'column', gap: '0.25rem', position: 'fixed', top: '56px', left: 0, right: 0, zIndex: 999, maxHeight: '80vh', overflowY: 'auto' }}>
        {links.map(link => <Link key={link.href} href={link.href} onClick={() => setMenuOpen(false)} style={{ color: pathname === link.href ? '#fdba74' : 'white', textDecoration: 'none', fontSize: '0.9rem', padding: '10px 12px', borderRadius: '8px' }}>{link.label}</Link>)}
      </div>}
      <div style={{ display: 'flex', flex: 1 }}>
        <aside className="admin-sidebar" style={{ width: '220px', background: 'white', borderRight: '1px solid #e2e8f0', flexDirection: 'column', position: 'sticky', top: '56px', height: 'calc(100vh - 56px)', overflowY: 'auto' }}>
          {links.map(link => <Link key={link.href} href={link.href} style={{ color: pathname === link.href ? '#1a3c8f' : '#64748b', textDecoration: 'none', fontSize: '0.85rem', fontWeight: pathname === link.href ? 700 : 500, padding: '12px 16px', borderRight: pathname === link.href ? '3px solid #1a3c8f' : '3px solid transparent', background: pathname === link.href ? '#dbeafe' : 'transparent' }}>{link.label}</Link>)}
        </aside>
        <main style={{ flex: 1, padding: '1.5rem 1rem', background: '#f8fafc', minHeight: 'calc(100vh - 56px)', overflowX: 'hidden' }}>
          {requestError && (
            <div role="alert" style={{ background: '#fff7ed', border: '1px solid #fed7aa', color: '#9a3412', borderRadius: '10px', padding: '12px', marginBottom: '1rem', fontSize: '0.82rem' }}>
              <p style={{ fontWeight: 700, marginBottom: '5px' }}>Admin data request mein dikkat</p>
              <p>{requestError}</p>
              <button onClick={() => window.location.reload()} style={{ marginTop: '9px', background: '#9a3412', color: 'white', border: 0, borderRadius: '7px', padding: '7px 12px', fontWeight: 700 }}>Retry</button>
            </div>
          )}
          {children}
        </main>
      </div>
      <style>{`@media (min-width: 768px) { .admin-sidebar { display: flex !important; } }`}</style>
    </div>
  )
}
