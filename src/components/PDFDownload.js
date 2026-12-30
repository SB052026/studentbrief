'use client'

import { useEffect, useState } from 'react'
import { submitPublicEvent } from '@/lib/submitPublicEvent'

export default function PDFDownload({ url, title, type = 'pdf', category = '', btnStyle = {} }) {
  const [downloading, setDownloading] = useState(false)
  const [shareLocation, setShareLocation] = useState(false)

  useEffect(() => {
    try { setShareLocation(Boolean(sessionStorage.getItem('sb_analytics_location'))) } catch {}
  }, [])

  function getDevice() {
    const ua = navigator.userAgent
    if (/Android/i.test(ua)) return 'Android'
    if (/iPhone|iPad/i.test(ua)) return 'iOS'
    if (/Windows/i.test(ua)) return 'Windows'
    if (/Mac/i.test(ua)) return 'macOS'
    if (/Linux/i.test(ua)) return 'Linux'
    if (/CrOS/i.test(ua)) return 'ChromeOS'
    return 'Unknown'
  }

  async function getLocation() {
    return new Promise(resolve => {
      if (!navigator.geolocation) { resolve({ lat: null, lng: null, name: null }); return }
      navigator.geolocation.getCurrentPosition(
        position => {
          const lat = position.coords.latitude, lng = position.coords.longitude
          resolve({ lat, lng, name: lat.toFixed(5) + ', ' + lng.toFixed(5) })
        },
        () => resolve({ lat: null, lng: null, name: null }),
        { timeout: 3000, maximumAge: 60000 }
      )
    })
  }

  async function handleDownload() {
    if (!url) return alert('PDF link available nahi hai!')
    const opened = window.open(url, '_blank')
    if (opened) opened.opener = null
    else window.location.assign(url)
    setDownloading(true)
    try {
      const location = shareLocation ? await getLocation() : { lat: null, lng: null, name: null }
      const locationConsent = shareLocation && location.lat !== null && location.lng !== null
      if (shareLocation && !locationConsent) setShareLocation(false)
      try {
        if (locationConsent) sessionStorage.setItem('sb_analytics_location', location.name)
        else if (shareLocation) sessionStorage.removeItem('sb_analytics_location')
      } catch {}
      await submitPublicEvent('pdf_download', {
        pdf_title: title, pdf_type: type, pdf_url: url,
        location_consent: locationConsent,
        location_lat: locationConsent ? location.lat : null,
        location_lng: locationConsent ? location.lng : null,
        location_name: locationConsent ? location.name : null,
        device: getDevice(), category,
      })
    } catch {}
    setDownloading(false)
  }

  return (
    <div style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'stretch', gap: '5px' }}>
      <label style={{ display: 'flex', alignItems: 'center', gap: '5px', color: '#64748b', fontSize: '.66rem', lineHeight: 1.25 }}>
        <input type="checkbox" checked={shareLocation} onChange={event => {
          setShareLocation(event.target.checked)
          if (!event.target.checked) { try { sessionStorage.removeItem('sb_analytics_location') } catch {} }
        }} />
        Share location (optional)
      </label>
      <button type="button" onClick={handleDownload} disabled={downloading} style={{
        background: 'linear-gradient(135deg, #16a34a, #22c55e)',
        color: 'white', border: 'none', padding: '8px 16px', borderRadius: '10px',
        cursor: downloading ? 'not-allowed' : 'pointer', fontWeight: 700, fontSize: '0.82rem',
        fontFamily: 'Poppins, sans-serif', ...btnStyle,
      }}>
        {downloading ? ' Opening...' : ' Download PDF'}
      </button>
    </div>
  )
}
