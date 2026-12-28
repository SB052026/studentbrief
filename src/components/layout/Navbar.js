'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { useUser } from '@/components/UserProvider'

export default function Navbar() {
  const { user, dbUser, signOut } = useUser()
  const [loggingOut, setLoggingOut] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState([])
  const [searching, setSearching] = useState(false)
  const [siteSettings, setSiteSettings] = useState({ logo_url: '', logo_size: '38', slogan: 'Every Student Deserves to Excel' })


  async function handleStudentLogout() {
    if (loggingOut) return
    setLoggingOut(true)
    try { await signOut(); window.location.replace('/') }
    catch { setLoggingOut(false) }
  }


  useEffect(() => {
    async function fetchSiteSettings() {
      try {
        const cached = sessionStorage.getItem('sb_site_settings')
        const cachedTime = sessionStorage.getItem('sb_cache_time')
        const cacheValid = cachedTime && (Date.now() - parseInt(cachedTime)) < 30 * 60 * 1000
        if (cached && cacheValid) {
          setSiteSettings(prev => ({ ...prev, ...JSON.parse(cached) }))
          return
        }
        const supabase = createClient()
        const { data } = await supabase.from('site_settings').select('*')
        const obj = {}
        data?.forEach(s => { obj[s.key] = s.value })
        sessionStorage.setItem('sb_site_settings', JSON.stringify(obj))
        sessionStorage.setItem('sb_cache_time', Date.now().toString())
        setSiteSettings(prev => ({ ...prev, ...obj }))
      } catch(e) {}
    }
    fetchSiteSettings()
  }, [])

  async function handleSearch(query) {
    // Sanitize input
    const clean = query.replace(/[<>'"]/g, '').substring(0, 100)
    setSearchQuery(clean)
    if (!clean || clean.length < 2) { setSearchResults([]); return }
    setSearching(true)
    try {
      const supabase = createClient()
      const { data } = await supabase.from('search_index').select('*').ilike('title', `%${clean}%`).limit(10)
      setSearchResults(data || [])
    } catch(e) {}
    setSearching(false)
  }

  function getSearchLink(item) {
    if (item.type === 'job') return `/jobs-explorer/${item.id}`
    if (item.type === 'result') return `/results-explorer/${item.id}`
    if (item.type === 'answerkey') return `/answerkey-explorer/${item.id}`
    if (item.type === 'admitcard') return `/admitcard-explorer/${item.id}`
    if (item.type === 'mock_test') return `/mock-test`
    if (item.type === 'pyp') return `/pyqs`
    if (item.type === 'syllabus') return '/syllabus-explorer'
    return '/'
  }

  function getTypeIcon(type) {
    const initials = { job: 'J', result: 'R', answerkey: 'A', admitcard: 'A', syllabus: 'S', mock_test: 'M', pyp: 'P' }
    return initials[type] || 'R'
  }

  function getTypeLabel(type) {
    const labels = { job: 'Job', result: 'Result', answerkey: 'Answer Key', admitcard: 'Admit Card', syllabus: 'Syllabus', mock_test: 'Mock Test', pyp: 'PYP' }
    return labels[type] || type
  }

  const menuLink = {
    color: 'rgba(255,255,255,0.85)', textDecoration: 'none',
    fontSize: '0.9rem', fontWeight: 500, padding: '10px 12px', borderRadius: '8px',
  }

  return (
    <nav style={{ background: 'rgba(38,7,95,0.97)', backdropFilter: 'blur(12px)', borderBottom: '1px solid rgba(255,255,255,0.1)', position: 'sticky', top: 0, zIndex: 50 }}>
      <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '0 10px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: '56px', boxSizing: 'border-box' }}>

        {/* Logo */}
        <Link href="/" style={{ textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0, overflow: 'hidden' }}>
          <img src={siteSettings.logo_url || '/logo.png'} alt="StudentBrief" style={{ borderRadius: '8px', objectFit: 'cover', display: 'block', width: '36px', height: '36px', flexShrink: 0 }} />
          <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.15, overflow: 'hidden' }}>
            <span style={{ fontSize: '1.05rem', fontWeight: 900, color: 'white', whiteSpace: 'nowrap' }}>Student<span style={{ color: '#F4640B' }}>Brief</span></span>
            <span style={{ fontSize: '0.5rem', color: 'rgba(191,219,254,0.85)', fontWeight: 500, whiteSpace: 'nowrap' }}>Every Student Deserves to Excel</span>
          </div>
        </Link>

        {/* Right Side */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '2px', flexShrink: 0 }}>
          <button aria-label={searchOpen ? 'Close search' : 'Open search'} onClick={() => { setSearchOpen(prev => !prev); setSearchQuery(''); setSearchResults([]) }} style={{ background: 'none', border: 'none', color: 'white', width: '38px', height: '38px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></svg>
          </button>
          <button onClick={() => setMenuOpen(!menuOpen)} style={{ background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.2)', color: 'white', width: '40px', height: '40px', borderRadius: '10px', cursor: 'pointer', fontSize: '1.1rem', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            {menuOpen ? '✕' : '☰'}
          </button>
        </div>
      </div>

      {/* Search Bar */}
      {searchOpen && (
        <div style={{ background: 'white', padding: '0.75rem 1rem', position: 'fixed', top: '56px', left: 0, right: 0, zIndex: 9999, boxShadow: '0 4px 20px rgba(0,0,0,0.15)' }}>
          <div style={{ position: 'relative', maxWidth: '600px', margin: '0 auto' }}>
            <input autoFocus value={searchQuery} onChange={e => handleSearch(e.target.value)} placeholder="Search jobs, results, mock tests..." style={{ width: '100%', padding: '10px 40px 10px 16px', borderRadius: '12px', border: '2px solid #1a3c8f', fontSize: '0.9rem', fontFamily: 'Poppins, sans-serif', outline: 'none', boxSizing: 'border-box' }} />
            {searching ? <span style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', color: '#64748b', fontSize: '.72rem' }}>Searching</span> : null}
          </div>
          {searchResults.length > 0 && (
            <div style={{ maxWidth: '600px', margin: '0.5rem auto 0', maxHeight: '60vh', overflowY: 'auto', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
              {searchResults.map((item, i) => (
                <Link key={i} href={getSearchLink(item)} onClick={() => { setSearchOpen(false); setSearchQuery(''); setSearchResults([]) }} style={{ textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '12px', padding: '10px 16px', borderBottom: '1px solid #f1f5f9', background: 'white' }}>
                  <span style={{ fontSize: '1.2rem', flexShrink: 0 }}>{getTypeIcon(item.type)}</span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{ fontSize: '0.85rem', fontWeight: 600, color: '#1e293b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.title}</p>
                    <p style={{ fontSize: '0.7rem', color: '#94a3b8' }}>{getTypeLabel(item.type)}</p>
                  </div>
                </Link>
              ))}
            </div>
          )}
          {searchQuery.length >= 2 && searchResults.length === 0 && !searching && (
            <div style={{ maxWidth: '600px', margin: '0.5rem auto 0', padding: '1rem', textAlign: 'center', color: '#94a3b8', fontSize: '0.85rem', background: 'white', borderRadius: '12px', border: '1px solid #e2e8f0' }}>Koi result nahi mila</div>
          )}
        </div>
      )}

      {/* Menu */}
      {menuOpen && (
        <div style={{ background: 'rgba(38,7,95,0.98)', backdropFilter: 'blur(10px)', padding: '0.75rem 1rem 1rem', display: 'flex', flexDirection: 'column', gap: '0.25rem', borderTop: '1px solid rgba(255,255,255,0.1)', position: 'fixed', top: '56px', left: 0, right: 0, zIndex: 9999, maxHeight: '80vh', overflowY: 'auto' }}>
          <Link href="/" onClick={() => setMenuOpen(false)} style={menuLink}>Home</Link>
          {user && dbUser?.role === 'student' ? (
            <>
              <Link href="/dashboard" onClick={() => setMenuOpen(false)} style={menuLink}>Student Dashboard</Link>
              <button type="button" onClick={handleStudentLogout} disabled={loggingOut} style={{ ...menuLink, textAlign: 'left', background: 'transparent', border: 0, cursor: 'pointer' }}>{loggingOut ? 'Signing out…' : 'Logout'}</button>
            </>
          ) : user ? (
            <Link href="/sb-control-7f3c9a2e/panel" onClick={() => setMenuOpen(false)} style={menuLink}>Admin Panel</Link>
          ) : (
            <Link href="/login" onClick={() => setMenuOpen(false)} style={menuLink}>Student Login</Link>
          )}
          <Link href="/contact" onClick={() => setMenuOpen(false)} style={menuLink}>Contact Us</Link>
        </div>
      )}


    </nav>
  )
}
