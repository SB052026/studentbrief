'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { inputStyle, labelStyle, btnPrimary, pageTitle } from '@/lib/adminStyles'

const INITIAL_FILTERS = { range: '7d', location: 'All Locations', service: 'All Services', device: 'All Devices', action: 'All' }
const panelStyle = { background: '#fff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '1rem', boxShadow: '0 2px 8px rgba(15,23,42,.04)', minWidth: 0 }
const muted = { color: '#64748b', fontSize: '.74rem' }
const tableWrap = { overflowX: 'auto', width: '100%' }
const thStyle = { textAlign: 'left', padding: '9px 10px', color: '#64748b', fontSize: '.68rem', fontWeight: 800, whiteSpace: 'nowrap', borderBottom: '1px solid #e2e8f0' }
const tdStyle = { padding: '10px', color: '#334155', fontSize: '.75rem', verticalAlign: 'top', borderBottom: '1px solid #f1f5f9' }

function formatDate(value) {
  if (!value) return '—'
  return new Date(value).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
}

function displayRating(value) {
  return value == null ? '—' : Number(value).toFixed(1) + ' / 5'
}

function Trend({ value }) {
  const positive = String(value || '').startsWith('+')
  const negative = String(value || '').startsWith('-')
  return <span style={{ color: positive ? '#15803d' : negative ? '#b91c1c' : '#64748b', fontSize: '.67rem', fontWeight: 800 }}>{value || '—'}</span>
}

function Empty({ children = 'No data for the selected filters.' }) {
  return <p style={{ ...muted, textAlign: 'center', padding: '1.25rem 0' }}>{children}</p>
}

export default function AdminAnalyticsPage() {
  const [filters, setFilters] = useState(INITIAL_FILTERS)
  const [dashboard, setDashboard] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [audienceTab, setAudienceTab] = useState('locations')
  const [feedbackLimit, setFeedbackLimit] = useState(50)
  const [instructions, setInstructions] = useState({ mock: '', pyp: '' })
  const [showInstructions, setShowInstructions] = useState(false)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => {
    let active = true
    const load = async () => {
      setLoading(true)
      setError('')
      const params = new URLSearchParams(filters)
      try {
        const response = await fetch('/api/admin/analytics?' + params.toString(), {
          cache: 'no-store', credentials: 'same-origin',
        })
        const payload = await response.json().catch(() => ({}))
        if (!response.ok || !payload.ok) throw new Error(payload.error || 'Analytics could not be loaded.')
        if (active) {
          setDashboard(payload.dashboard)
          setFeedbackLimit(50)
        }
      } catch (loadError) {
        if (active) setError(loadError.message || 'Analytics could not be loaded.')
      } finally {
        if (active) setLoading(false)
      }
    }
    load()
    const refresh = setInterval(load, 30000)
    return () => { active = false; clearInterval(refresh) }
  }, [filters])

  useEffect(() => {
    let active = true
    async function loadInstructions() {
      try {
        const supabase = createClient()
        const { data, error: settingsError } = await supabase.from('site_settings').select('key,value')
          .in('key', ['mock_instructions', 'pyp_instructions'])
        if (settingsError) return
        const values = {}
        data?.forEach(row => { values[row.key] = row.value })
        if (active) setInstructions({ mock: values.mock_instructions || '', pyp: values.pyp_instructions || '' })
      } catch {}
    }
    loadInstructions()
    return () => { active = false }
  }, [])

  function updateFilter(key, value) {
    setFilters(current => ({ ...current, [key]: value }))
  }

  function exportCsv() {
    const params = new URLSearchParams({ ...filters, format: 'csv' })
    window.location.assign('/api/admin/analytics?' + params.toString())
  }

  async function saveInstructions() {
    setSaving(true)
    setMessage('')
    try {
      const supabase = createClient()
      const [mockResult, pypResult] = await Promise.all([
        supabase.from('site_settings').upsert({ key: 'mock_instructions', value: instructions.mock }, { onConflict: 'key' }),
        supabase.from('site_settings').upsert({ key: 'pyp_instructions', value: instructions.pyp }, { onConflict: 'key' }),
      ])
      if (mockResult.error || pypResult.error) throw new Error('Instructions could not be saved.')
      setMessage('Instructions saved.')
    } catch (saveError) {
      setMessage(saveError.message || 'Save failed.')
    } finally {
      setSaving(false)
    }
  }

  const options = dashboard?.filtersOptions || { locations: ['All Locations', 'Location Not Shared'], services: ['All Services'], devices: ['All Devices'], actions: ['All', 'Click', 'View', 'Download'] }
  const kpis = dashboard?.kpis || {}
  const cards = [
    { key: 'totalClicks', label: 'Total Clicks', value: kpis.totalClicks ?? 0 },
    { key: 'uniqueStudents', label: 'Unique Students', value: kpis.uniqueStudents ?? 0 },
    { key: 'activeLocations', label: 'Active Locations', value: kpis.activeLocations ?? 0 },
    { key: 'viewsDownloads', label: 'Views & Downloads', value: kpis.viewsDownloads ?? 0 },
    { key: 'averageRating', label: 'Average Star Rating', value: displayRating(kpis.averageRating) },
  ]

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap', marginBottom: '1rem' }}>
        <h1 style={pageTitle}>Analytics</h1>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button type="button" onClick={() => setFilters(INITIAL_FILTERS)} style={{ border: '1px solid #cbd5e1', background: '#fff', color: '#475569', padding: '8px 12px', borderRadius: '9px', fontWeight: 700, fontSize: '.75rem', cursor: 'pointer' }}>Reset filters</button>
          <button type="button" onClick={exportCsv} disabled={!dashboard || loading} style={{ border: 0, background: '#172f68', color: '#fff', padding: '8px 14px', borderRadius: '9px', fontWeight: 800, fontSize: '.75rem', cursor: 'pointer', opacity: !dashboard || loading ? .5 : 1 }}>Export CSV</button>
        </div>
      </div>

      <section style={{ ...panelStyle, marginBottom: '1rem' }}>
        <div className="sb-analytics-filters">
          {[
            ['range', 'Date Range', [['today', 'Today'], ['7d', '7 Days'], ['30d', '30 Days'], ['all', 'All Time']]],
            ['location', 'Location', options.locations.map(value => [value, value])],
            ['service', 'Service', options.services.map(value => [value, value])],
            ['device', 'Device / OS', options.devices.map(value => [value, value])],
            ['action', 'Action', options.actions.map(value => [value, value])],
          ].map(([key, label, values]) => (
            <label key={key} style={{ display: 'grid', gap: '5px', minWidth: 0 }}>
              <span style={{ ...labelStyle, margin: 0 }}>{label}</span>
              <select value={filters[key]} onChange={event => updateFilter(key, event.target.value)} style={{ ...inputStyle, minHeight: '40px', padding: '8px', fontSize: '.76rem', margin: 0 }}>
                {values.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
              </select>
            </label>
          ))}
        </div>
        <p style={{ ...muted, margin: '9px 0 0' }}>{dashboard?.periodLabel || 'Filters update all dashboard sections.'} · Auto-refreshes every 30 seconds.</p>
      </section>

      {error && <div role="alert" style={{ background: '#fff7ed', color: '#9a3412', border: '1px solid #fed7aa', borderRadius: '10px', padding: '12px', marginBottom: '1rem', fontSize: '.8rem' }}>{error}</div>}
      {loading && <p role="status" style={{ ...muted, marginBottom: '1rem' }}>Loading filtered analytics…</p>}

      <section className="sb-analytics-kpis" style={{ display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: '10px', marginBottom: '1rem' }}>
        {cards.map(card => (
          <div key={card.key} style={{ ...panelStyle, padding: '.85rem' }}>
            <p style={{ ...muted, fontWeight: 700 }}>{card.label}</p>
            <p style={{ color: '#172f68', fontSize: '1.45rem', fontWeight: 900, lineHeight: 1.25, margin: '.25rem 0' }}>{card.value}</p>
            <Trend value={dashboard?.trends?.[card.key]} />
            <span style={{ ...muted, marginLeft: '5px' }}>vs previous period</span>
          </div>
        ))}
      </section>

      <div className="sb-analytics-cards">
        <section style={panelStyle}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginBottom: '.75rem' }}>
            <h2 style={{ color: '#172f68', fontSize: '.95rem', fontWeight: 900 }}>Real-Time Activity</h2>
            <span style={{ ...muted }}>{dashboard?.activity?.length || 0} latest events</span>
          </div>
          {dashboard?.activity?.length ? (
            <div style={{ display: 'grid', gap: '8px', maxHeight: '520px', overflowY: 'auto' }}>
              {dashboard.activity.map(row => (
                <article key={row.id} style={{ background: '#f8fafc', border: '1px solid #edf2f7', borderRadius: '9px', padding: '9px 10px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '10px', alignItems: 'flex-start' }}>
                    <strong style={{ color: '#1e293b', fontSize: '.78rem', overflowWrap: 'anywhere' }}>{row.service} · {row.item_title}</strong>
                    <span style={{ color: row.action === 'Download' ? '#15803d' : row.action === 'View' ? '#1d4ed8' : '#9a3412', background: '#fff', border: '1px solid #e2e8f0', borderRadius: '99px', padding: '2px 7px', fontSize: '.62rem', fontWeight: 800, whiteSpace: 'nowrap' }}>{row.action}</span>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px 12px', marginTop: '5px', ...muted }}>
                    <span>{formatDate(row.created_at)}</span><span>{row.student_name}</span><span>{row.device}</span>
                    <span>{row.location_name}</span>
                  </div>
                </article>
              ))}
            </div>
          ) : <Empty />}
        </section>

        <section style={panelStyle}>
          <h2 style={{ color: '#172f68', fontSize: '.95rem', fontWeight: 900, marginBottom: '.75rem' }}>Audience Breakdown</h2>
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '.75rem' }}>
            {[
              ['locations', 'Location List'], ['devices', 'Device / OS'], ['hours', 'Peak Hours'],
            ].map(([key, title]) => (
              <button key={key} type="button" onClick={() => setAudienceTab(key)} style={{ border: '1px solid ' + (audienceTab === key ? '#172f68' : '#dbe3ef'), background: audienceTab === key ? '#172f68' : '#f8fafc', color: audienceTab === key ? '#fff' : '#475569', padding: '7px 10px', borderRadius: '8px', fontSize: '.7rem', fontWeight: 800, cursor: 'pointer' }}>{title}</button>
            ))}
          </div>
          {audienceTab === 'locations' && (dashboard?.locations?.length ? (
            <div style={tableWrap}><table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead><tr><th style={thStyle}>Location</th><th style={thStyle}>Students</th><th style={thStyle}>Clicks</th><th style={thStyle}>Services Used</th></tr></thead>
              <tbody>{dashboard.locations.map(row => <tr key={row.location}><td style={tdStyle}>{row.location}</td><td style={tdStyle}>{row.students}</td><td style={tdStyle}>{row.clicks}</td><td style={tdStyle}>{row.services.join(', ')}</td></tr>)}</tbody>
            </table></div>
          ) : <Empty />)}
          {audienceTab === 'devices' && (dashboard?.devices?.length ? (
            <div style={tableWrap}><table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead><tr><th style={thStyle}>Device / OS</th><th style={thStyle}>Students</th><th style={thStyle}>Clicks</th></tr></thead>
              <tbody>{dashboard.devices.map(row => <tr key={row.device}><td style={tdStyle}>{row.device}</td><td style={tdStyle}>{row.students}</td><td style={tdStyle}>{row.clicks}</td></tr>)}</tbody>
            </table></div>
          ) : <Empty />)}
          {audienceTab === 'hours' && (
            <div className="sb-analytics-hours">
              {(dashboard?.peakHours || []).map(row => (
                <div key={row.hour} style={{ background: '#f8fafc', borderRadius: '7px', padding: '7px 5px', textAlign: 'center', border: '1px solid #edf2f7' }}>
                  <div style={{ height: '44px', display: 'flex', alignItems: 'end', justifyContent: 'center' }}><div style={{ width: '13px', maxHeight: '42px', height: (row.count ? Math.max(4, row.count / Math.max(1, ...dashboard.peakHours.map(item => item.count)) * 42) : 0) + 'px', background: '#2f5597', borderRadius: '4px 4px 0 0' }} /></div>
                  <strong style={{ display: 'block', fontSize: '.64rem', color: '#334155' }}>{String(row.hour).padStart(2, '0')}:00</strong>
                  <span style={{ ...muted, fontSize: '.62rem' }}>{row.count}</span>
                </div>
              ))}
            </div>
          )}
          <p style={{ ...muted, marginTop: '.65rem' }}>Peak-hour times use India Standard Time. Student counts include identified accounts and Live Test registrations only.</p>
        </section>

        <section style={panelStyle}>
          <h2 style={{ color: '#172f68', fontSize: '.95rem', fontWeight: 900, marginBottom: '.8rem' }}>Views, Downloads & Content Performance</h2>
          <h3 style={{ color: '#334155', fontSize: '.78rem', fontWeight: 800, marginBottom: '.5rem' }}>View & Download Tracker</h3>
          {dashboard?.viewDownloads?.length ? (
            <div style={{ ...tableWrap, marginBottom: '1rem' }}><table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead><tr><th style={thStyle}>Service / Item</th><th style={thStyle}>Action</th><th style={thStyle}>Count</th><th style={thStyle}>Location / Device</th></tr></thead>
              <tbody>{dashboard.viewDownloads.map((row, index) => <tr key={index}><td style={tdStyle}>{row.service}<br /><strong>{row.item}</strong></td><td style={tdStyle}>{row.action}</td><td style={tdStyle}>{row.count}</td><td style={tdStyle}>{row.locationOrDevice}</td></tr>)}</tbody>
            </table></div>
          ) : <Empty />}
          <div className="sb-analytics-performance">
            <div>
              <h3 style={{ color: '#15803d', fontSize: '.76rem', fontWeight: 800, marginBottom: '.4rem' }}>Top Performing</h3>
              {(dashboard?.topContent || []).map((row, index) => <p key={index} style={{ fontSize: '.72rem', color: '#334155', padding: '5px 0', borderBottom: '1px solid #f1f5f9' }}>{index + 1}. {row.service}: {row.item} <strong>({row.count})</strong></p>)}
              {!dashboard?.topContent?.length && <Empty />}
            </div>
            <div>
              <h3 style={{ color: '#b45309', fontSize: '.76rem', fontWeight: 800, marginBottom: '.4rem' }}>Lowest Activity</h3>
              {(dashboard?.lowContent || []).map((row, index) => <p key={index} style={{ fontSize: '.72rem', color: '#334155', padding: '5px 0', borderBottom: '1px solid #f1f5f9' }}>{row.service}: {row.item} <strong>({row.count})</strong></p>)}
              {!dashboard?.lowContent?.length && <Empty />}
            </div>
          </div>
          <h3 style={{ color: '#334155', fontSize: '.78rem', fontWeight: 800, margin: '1rem 0 .5rem' }}>Test Completion Funnel</h3>
          <div style={{ display: 'grid', gap: '8px' }}>
            {(dashboard?.funnel || []).map(row => (
              <div key={row.service} style={{ background: '#f8fafc', borderRadius: '9px', padding: '9px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', fontSize: '.73rem', color: '#334155', fontWeight: 800 }}>
                  <span>{row.service}</span><span>{row.started} started · {row.completed} completed · {row.completionRate}%</span>
                </div>
                <div style={{ height: '6px', background: '#e2e8f0', borderRadius: '99px', marginTop: '7px', overflow: 'hidden' }}><div style={{ width: Math.min(100, row.completionRate) + '%', height: '100%', background: '#15803d' }} /></div>
              </div>
            ))}
          </div>
          <p style={{ ...muted, marginTop: '.55rem' }}>Mock Test counts use recorded attempts; PYQ and Live Test counts use tracked start and completion events.</p>
        </section>

        <section style={panelStyle}>
          <h2 style={{ color: '#172f68', fontSize: '.95rem', fontWeight: 900, marginBottom: '.75rem' }}>Feedback & Ratings</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: '8px', marginBottom: '.9rem' }}>
            <div style={{ background: '#fff7ed', borderRadius: '9px', padding: '10px' }}><p style={muted}>Average Rating</p><strong style={{ color: '#b45309', fontSize: '1.3rem' }}>{displayRating(dashboard?.feedbackSummary?.averageRating)}</strong></div>
            <div style={{ background: '#f0fdf4', borderRadius: '9px', padding: '10px' }}><p style={muted}>Total Ratings</p><strong style={{ color: '#166534', fontSize: '1.3rem' }}>{dashboard?.feedbackSummary?.total || 0}</strong></div>
          </div>
          <h3 style={{ color: '#334155', fontSize: '.76rem', fontWeight: 800, marginBottom: '.4rem' }}>Liked Services</h3>
          {(dashboard?.feedbackSummary?.likedServices || []).map(row => <p key={row.service} style={{ fontSize: '.73rem', color: '#334155', display: 'flex', justifyContent: 'space-between', padding: '5px 0', borderBottom: '1px solid #f1f5f9' }}><span>{row.service}</span><strong>{row.count}</strong></p>)}
          <h3 style={{ color: '#334155', fontSize: '.76rem', fontWeight: 800, margin: '1rem 0 .5rem' }}>Submitted Ratings</h3>
          <div style={{ display: 'grid', gap: '8px', maxHeight: '520px', overflowY: 'auto' }}>
            {(dashboard?.feedback || []).slice(0, feedbackLimit).map(row => (
              <article key={row.id} style={{ border: '1px solid #edf2f7', borderRadius: '9px', padding: '9px', background: '#fbfdff' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                  <strong style={{ color: '#b45309', fontSize: '.8rem' }}>{'★'.repeat(Number(row.rating || 0))}{'☆'.repeat(5 - Number(row.rating || 0))}</strong>
                  <span style={muted}>{formatDate(row.created_at)}</span>
                </div>
                <p style={{ color: '#334155', fontSize: '.75rem', marginTop: '4px' }}><strong>{row.student_name}</strong> · Likes: {row.liked_service || 'Not specified'}</p>
                {row.comment && <p style={{ color: '#475569', fontSize: '.74rem', marginTop: '4px', overflowWrap: 'anywhere' }}>{row.comment}</p>}
                <p style={{ ...muted, marginTop: '4px' }}>{row.device || 'Unknown'} · {row.page || 'Page not recorded'}</p>
              </article>
            ))}
            {!dashboard?.feedback?.length && <Empty>There are no ratings for these filters.</Empty>}
          </div>
          {(dashboard?.feedback?.length || 0) > feedbackLimit && <button type="button" onClick={() => setFeedbackLimit(value => value + 50)} style={{ marginTop: '10px', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '7px 12px', background: '#fff', color: '#334155', fontSize: '.72rem', fontWeight: 800, cursor: 'pointer' }}>Load more ratings</button>}
        </section>
      </div>

      <section style={{ ...panelStyle, marginTop: '1rem' }}>
        <button type="button" onClick={() => setShowInstructions(value => !value)} style={{ border: 0, background: 'transparent', padding: 0, color: '#172f68', fontWeight: 900, fontSize: '.85rem', cursor: 'pointer' }}> {showInstructions ? 'Hide' : 'Manage'} Mock Test / PYQ Instructions</button>
        {showInstructions && <div style={{ marginTop: '1rem' }}>
          {message && <p role="status" style={{ color: message.includes('saved') ? '#15803d' : '#b91c1c', fontSize: '.78rem', marginBottom: '.6rem' }}>{message}</p>}
          <label style={labelStyle}>Mock Test Instructions</label>
          <textarea style={{ ...inputStyle, minHeight: '120px', resize: 'vertical' }} value={instructions.mock} onChange={event => setInstructions(value => ({ ...value, mock: event.target.value }))} />
          <label style={labelStyle}>PYQ Instructions</label>
          <textarea style={{ ...inputStyle, minHeight: '120px', resize: 'vertical' }} value={instructions.pyp} onChange={event => setInstructions(value => ({ ...value, pyp: event.target.value }))} />
          <button type="button" onClick={saveInstructions} disabled={saving} style={{ ...btnPrimary, marginTop: '8px' }}>{saving ? 'Saving…' : 'Save Instructions'}</button>
        </div>}
      </section>

      <style>{'.sb-analytics-filters{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px}.sb-analytics-kpis{grid-template-columns:repeat(5,minmax(0,1fr))!important}.sb-analytics-cards{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;align-items:start}.sb-analytics-hours{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:6px}.sb-analytics-performance{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}@media(max-width:1050px){.sb-analytics-filters{grid-template-columns:repeat(3,minmax(0,1fr))}.sb-analytics-kpis{grid-template-columns:repeat(3,minmax(0,1fr))!important}}@media(max-width:700px){.sb-analytics-filters{grid-template-columns:repeat(2,minmax(0,1fr))}.sb-analytics-kpis{grid-template-columns:repeat(2,minmax(0,1fr))!important}.sb-analytics-cards{grid-template-columns:1fr}.sb-analytics-hours{grid-template-columns:repeat(4,minmax(0,1fr))}}@media(max-width:420px){.sb-analytics-filters{grid-template-columns:1fr}.sb-analytics-performance{grid-template-columns:1fr}}'}</style>
    </div>
  )
}
