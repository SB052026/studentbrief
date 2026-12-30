'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'

export default function Footer() {
  const [settings, setSettings] = useState({})
  const [socials, setSocials] = useState([])

  useEffect(() => {
    let active = true
    async function load() {
      const supabase = createClient()
      const [{ data }, { data: links }] = await Promise.all([
        supabase.from('site_settings').select('key,value').in('key', ['logo_url', 'slogan', 'app_download_link']),
        supabase.from('social_media_links').select('id,platform_name,url').order('sort_order').order('platform_name'),
      ])
      if (!active) return
      const values = {}
      for (const row of data || []) values[row.key] = row.value
      setSettings(values)
      setSocials(links || [])
    }
    load()
    const refresh = () => load()
    window.addEventListener('studentbrief:settings-updated', refresh)
    return () => { active = false; window.removeEventListener('studentbrief:settings-updated', refresh) }
  }, [])

  const linkStyle = { color: 'rgba(191,219,254,0.75)', fontSize: '0.8rem', textDecoration: 'none' }
  return <footer style={{ background: 'linear-gradient(135deg, #26075F, #26075F)', marginTop: 'auto' }}>
    <div style={{ maxWidth: 1100, margin: '0 auto', padding: '2.5rem 1rem 1.5rem' }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '2rem' }}>
        <div>
          {settings.logo_url ? <img src={settings.logo_url} alt="StudentBrief" style={{ display: 'block', width: 'min(150px, 40vw)', height: 52, maxWidth: 150, maxHeight: 52, objectFit: 'contain', objectPosition: 'left center', marginBottom: 10 }} /> : <h3 style={{ fontSize: '1.3rem', fontWeight: 900, color: 'white', marginBottom: '0.75rem' }}>Student<span style={{ color: '#F4640B' }}>Brief</span></h3>}
          <p style={{ color: 'rgba(191,219,254,0.7)', fontSize: '0.8rem', lineHeight: 1.6 }}>{settings.slogan || 'Latest Govt Jobs, Results, Mock Tests, Previous Year Papers aur Live Tests students ke liye.'}</p>
          {settings.app_download_link && <a href={settings.app_download_link} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-block', marginTop: 12, color: 'white', background: '#F4640B', borderRadius: 8, padding: '8px 12px', textDecoration: 'none', fontSize: 12, fontWeight: 700 }}>Download App</a>}
        </div>
        <div>
          <h4 style={{ fontWeight: 700, color: '#F4640B', fontSize: '0.9rem', marginBottom: '0.75rem' }}>Quick Links</h4>
          <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <li><Link href="/jobs-explorer" style={linkStyle}>Latest Jobs</Link></li>
            <li><Link href="/results-explorer" style={linkStyle}>Latest Results</Link></li>
            <li><Link href="/mock-test" style={linkStyle}>Mock Test</Link></li>
            <li><Link href="/pyqs" style={linkStyle}>Previous Year Papers</Link></li>
          </ul>
        </div>
        <div>
          <h4 style={{ fontWeight: 700, color: '#F4640B', fontSize: '0.9rem', marginBottom: '0.75rem' }}>Information</h4>
          <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <li><Link href="/about" style={linkStyle}>About Us</Link></li>
            <li><Link href="/contact" style={linkStyle}>Contact Us</Link></li>
            <li><Link href="/privacy" style={linkStyle}>Privacy Policy</Link></li>
            <li><Link href="/terms" style={linkStyle}>Terms & Conditions</Link></li>
            <li><Link href="/refund" style={linkStyle}>Refund Policy</Link></li>
          </ul>
        </div>
      </div>
      {socials.length > 0 && <div style={{ display: 'flex', justifyContent: 'center', flexWrap: 'wrap', gap: 14, borderTop: '1px solid rgba(255,255,255,.1)', marginTop: 24, paddingTop: 18 }}>
        {socials.map(item => <a key={item.id} href={item.url} target="_blank" rel="noopener noreferrer" style={{ color: 'rgba(191,219,254,.85)', textDecoration: 'none', fontSize: 13 }}>{item.platform_name}</a>)}
      </div>}
      <p style={{ color: 'rgba(191,219,254,0.6)', fontSize: '0.8rem', borderTop: '1px solid rgba(255,255,255,.1)', marginTop: 24, paddingTop: 18, textAlign: 'center' }}>2026 StudentBrief.in — All Rights Reserved</p>
    </div>
  </footer>
}
