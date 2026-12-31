'use client'

import { useCallback, useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { pageTitle } from '@/lib/adminStyles'

const cardStyle = {
  minWidth: 0,
  background: '#fff',
  border: '1px solid #e2e8f0',
  borderRadius: 14,
  padding: 18,
  boxShadow: '0 2px 8px rgba(15,23,42,0.04)',
}

const mutedStyle = { color: '#64748b', fontSize: 12, lineHeight: 1.5 }
const valueStyle = { color: '#334155', fontSize: 13, lineHeight: 1.55, overflowWrap: 'anywhere' }
const retryButtonStyle = {
  marginTop: 8, padding: '7px 12px', border: '1px solid #cbd5e1',
  borderRadius: 8, background: '#fff', color: '#1e3a8a',
  fontSize: 12, fontWeight: 700, cursor: 'pointer',
}
const rowButtonStyle = {
  width: '100%', minWidth: 0, display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(90px, auto)',
  alignItems: 'center', gap: 12, padding: '13px 14px', border: '1px solid #e2e8f0',
  borderRadius: 10, background: '#fff', color: '#172f68', textAlign: 'left', cursor: 'pointer',
}
const detailPanelStyle = {
  marginTop: 12, padding: 15, border: '1px solid #cbd5e1', borderRadius: 10,
  background: '#f8fafc', display: 'grid', gap: 10, minWidth: 0,
}
const studentActionButton = {
  minHeight: 30, padding: '5px 10px', borderRadius: 7, border: '1px solid #cbd5e1',
  background: '#fff', color: '#1e3a8a', fontSize: 12, lineHeight: 1.2, fontWeight: 800,
  cursor: 'pointer', whiteSpace: 'nowrap',
}
const deleteActionButton = {
  ...studentActionButton, borderColor: '#fecaca', color: '#b91c1c',
}
const backButtonStyle = {
  justifySelf: 'start', border: '1px solid #cbd5e1', borderRadius: 8,
  padding: '8px 12px', background: '#fff', color: '#1e3a8a',
  fontSize: 13, fontWeight: 700, cursor: 'pointer',
}

function formatDate(value) {
  if (!value) return 'Not recorded'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? 'Not recorded' : date.toLocaleString('en-IN')
}

function displayValue(value) {
  if (value === null || value === undefined || String(value).trim() === '') return '—'
  if (Array.isArray(value)) return value.length ? value.join(', ') : '—'
  if (typeof value === 'object') return Object.keys(value).length ? JSON.stringify(value) : '—'
  return String(value)
}

function Detail({ label, value }) {
  return (
    <div style={{ minWidth: 0 }}>
      <span style={{ ...mutedStyle, fontWeight: 700 }}>{label}: </span>
      <span style={valueStyle}>{displayValue(value)}</span>
    </div>
  )
}

function ListStatus({ loading, error, count, emptyText, onRetry }) {
  if (loading) return <p role="status" style={mutedStyle}>Loading records...</p>
  if (error) {
    return (
      <div>
        <p role="alert" style={{ color: '#b91c1c', fontSize: 13 }}>{error}</p>
        <button type="button" onClick={onRetry} style={retryButtonStyle}>Retry</button>
      </div>
    )
  }
  if (!count) return <p style={mutedStyle}>{emptyText}</p>
  return null
}

function StudentActions({ student, busy, feedback, onBlock, onDelete }) {
  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, minWidth: 0 }}>
        <strong style={{ color: '#172f68', fontSize: 13, fontWeight: 900 }}>Student Full Information</strong>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', flexWrap: 'wrap', gap: 6, marginLeft: 'auto', maxWidth: '100%' }}>
          <button type="button" onClick={onBlock} disabled={busy} style={{ ...studentActionButton, opacity: busy ? 0.6 : 1 }}>
            {student.is_blocked ? 'Unblock' : 'Block'}
          </button>
          <button type="button" onClick={onDelete} disabled={busy} style={{ ...deleteActionButton, opacity: busy ? 0.6 : 1 }}>
            Delete
          </button>
        </div>
      </div>
      {feedback && <p role="status" style={{ color: feedback.startsWith('Error:') ? '#b91c1c' : '#166534', fontSize: 12, margin: 0 }}>{feedback}</p>}
    </>
  )
}

function StudentDetails({ student, busy, feedback, onBlock, onDelete }) {
  return (
    <div style={detailPanelStyle}>
      <StudentActions student={student} busy={busy} feedback={feedback} onBlock={onBlock} onDelete={onDelete} />
      <Detail label="Student Name" value={student.name} />
      <Detail label="Mobile" value={student.mobile} />
      <Detail label="Email" value={student.email} />
      <Detail label="Age" value={student.age} />
      <Detail label="Education" value={student.education} />
      <Detail label="State" value={student.state} />
      <Detail label="District" value={student.district} />
      <Detail label="City" value={student.city} />
      <Detail label="Village" value={student.village} />
      <Detail label="Pincode" value={student.pincode} />
      <Detail label="Interested exams / jobs" value={student.interested_jobs} />
      <Detail label="Profile saved" value={formatDate(student.created_at)} />
    </div>
  )
}

function LiveDetails({ student, busy, feedback, onBlock, onDelete }) {
  return (
    <div style={detailPanelStyle}>
      <StudentActions student={student} busy={busy} feedback={feedback} onBlock={onBlock} onDelete={onDelete} />
      <Detail label="Student Name" value={student.name} />
      <Detail label="Mobile" value={student.mobile} />
      <Detail label="Age" value={student.age} />
      <Detail label="City" value={student.city} />
      <Detail label="Registered" value={formatDate(student.registered_at)} />
    </div>
  )
}

export default function AdminContactsPage() {
  const [studentProfiles, setStudentProfiles] = useState([])
  const [studentLoading, setStudentLoading] = useState(true)
  const [studentError, setStudentError] = useState('')
  const [liveRegistrations, setLiveRegistrations] = useState([])
  const [liveLoading, setLiveLoading] = useState(true)
  const [liveError, setLiveError] = useState('')
  const [mobileView, setMobileView] = useState({ screen: 'home', source: null, studentId: null })
  const [desktopSelection, setDesktopSelection] = useState(null)
  const [actionBusy, setActionBusy] = useState('')
  const [actionFeedback, setActionFeedback] = useState('')

  const fetchStudentProfiles = useCallback(async () => {
    setStudentLoading(true)
    setStudentError('')
    try {
      const { data, error } = await createClient()
        .from('users')
        .select('id,name,email,mobile,age,education,state,district,city,village,pincode,interested_jobs,created_at,is_blocked')
        .order('created_at', { ascending: false })
        .limit(1000)
      if (error) throw error
      setStudentProfiles(data || [])
    } catch {
      setStudentProfiles([])
      setStudentError('Student Login records load nahi ho paaye. Access ya connection check karke retry karein.')
    } finally {
      setStudentLoading(false)
    }
  }, [])

  const fetchLiveRegistrations = useCallback(async () => {
    setLiveLoading(true)
    setLiveError('')
    try {
      const { data, error } = await createClient()
        .from('live_test_registrations')
        .select('id,name,mobile,age,registered_at,is_blocked')
        .order('registered_at', { ascending: false })
        .limit(1000)
      if (error) throw error
      setLiveRegistrations(data || [])
    } catch {
      setLiveRegistrations([])
      setLiveError('Live Test registrations load nahi ho paaye. Access ya connection check karke retry karein.')
    } finally {
      setLiveLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchStudentProfiles()
    fetchLiveRegistrations()
  }, [fetchStudentProfiles, fetchLiveRegistrations])

  const studentSource = 'student'
  const liveSource = 'live'
  const selectedStudent = mobileView.source === studentSource
    ? studentProfiles.find(item => item.id === mobileView.studentId)
    : mobileView.source === liveSource
      ? liveRegistrations.find(item => item.id === mobileView.studentId)
      : null

  async function handleStudentAction(source, student, action) {
    const isDelete = action === 'delete'
    const prompt = isDelete
      ? (source === liveSource
        ? 'Permanently delete only this Live Test registration row? The Supabase Auth account will remain untouched.'
        : 'Permanently delete only this Student profile row? The Supabase Auth account will remain untouched.')
      : (source === liveSource
        ? (student.is_blocked
          ? 'Unblock only this Live Test registration row?'
          : 'Block only this Live Test registration row?')
        : (student.is_blocked
          ? 'Unblock only this Student profile row? The Supabase Auth account will remain untouched.'
          : 'Block only this Student profile row? The Supabase Auth account will remain untouched.'))
    if (!window.confirm(prompt)) return

    const actionKey = `${source}:${student.id}`
    setActionBusy(actionKey)
    setActionFeedback('')
    try {
      const response = await fetch('/api/admin/contact-students', {
        method: 'POST',
        credentials: 'include',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ source, studentId: student.id, action }),
      })
      const result = await response.json().catch(() => ({}))
      if (!response.ok || !result.ok) throw new Error(result.error || 'Action could not be completed.')

      if (isDelete) {
        if (source === studentSource) setStudentProfiles(current => current.filter(item => item.id !== student.id))
        else setLiveRegistrations(current => current.filter(item => item.id !== student.id))
        setDesktopSelection(current => current?.source === source && current.id === student.id ? null : current)
        setMobileView(current => current.source === source && current.studentId === student.id
          ? { ...current, screen: 'list', studentId: null }
          : current)
      } else {
        const update = setter => setter(current => current.map(item =>
          item.id === student.id ? { ...item, is_blocked: result.is_blocked } : item
        ))
        if (source === studentSource) update(setStudentProfiles)
        else update(setLiveRegistrations)
        setActionFeedback(result.is_blocked ? 'Student blocked.' : 'Student unblocked.')
      }
    } catch (error) {
      setActionFeedback(`Error: ${error.message || 'Action failed. Please retry.'}`)
    } finally {
      setActionBusy('')
    }
  }

  function renderRows(source, records, loading, error, retry, emptyText) {
    return (
      <>
        <ListStatus loading={loading} error={error} count={records.length} emptyText={emptyText} onRetry={retry} />
        {!loading && !error && records.length > 0 && (
          <div style={{ display: 'grid', gap: 8 }}>
            {records.map(student => {
              const selected = desktopSelection?.source === source && desktopSelection.id === student.id
              return (
                <div key={student.id}>
                  <button
                    type="button"
                    onClick={() => setDesktopSelection(selected ? null : { source, id: student.id })}
                    aria-expanded={selected}
                    style={{ ...rowButtonStyle, borderColor: selected ? '#2563eb' : '#e2e8f0', background: selected ? '#eff6ff' : '#fff' }}
                  >
                    <strong style={{ fontSize: 14, overflowWrap: 'anywhere' }}>{displayValue(student.name)}</strong>
                    <span style={{ color: '#475569', fontSize: 13, textAlign: 'right' }}>{displayValue(student.city)}</span>
                  </button>
                  {selected && (source === studentSource
                    ? <StudentDetails student={student} busy={actionBusy === `${source}:${student.id}`} feedback={actionFeedback} onBlock={() => handleStudentAction(source, student, 'toggle-block')} onDelete={() => handleStudentAction(source, student, 'delete')} />
                    : <LiveDetails student={student} busy={actionBusy === `${source}:${student.id}`} feedback={actionFeedback} onBlock={() => handleStudentAction(source, student, 'toggle-block')} onDelete={() => handleStudentAction(source, student, 'delete')} />)}
                </div>
              )
            })}
          </div>
        )}
        <button type="button" onClick={retry} disabled={loading} style={retryButtonStyle}>
          Refresh {source === studentSource ? 'Student' : 'Live Test'} List
        </button>
      </>
    )
  }

  function openMobileList(source) {
    setMobileView({ screen: 'list', source, studentId: null })
  }

  const mobileRecords = mobileView.source === studentSource ? studentProfiles : liveRegistrations
  const mobileLoading = mobileView.source === studentSource ? studentLoading : liveLoading
  const mobileError = mobileView.source === studentSource ? studentError : liveError
  const mobileRetry = mobileView.source === studentSource ? fetchStudentProfiles : fetchLiveRegistrations
  const mobileTitle = mobileView.source === studentSource ? 'Student Login / Registration' : 'Live Test Registration'

  return (
    <div style={{ width: '100%', maxWidth: 1440, margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 18 }}>
        <h1 style={pageTitle}>Student Registrations</h1>
        <span className="desktop-source-note" style={{ color: '#64748b', fontSize: 12 }}>Separate Supabase sources</span>
      </div>

      <div className="desktop-contact-layout">
        <section aria-labelledby="student-login-heading" style={cardStyle}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, marginBottom: 14 }}>
            <div style={{ display: 'grid', gap: 8, justifyItems: 'start' }}><button type="button" onClick={async () => { try { const response = await fetch('/api/admin/contact-export?source=student', { credentials: 'same-origin', cache: 'no-store' }); if (!response.ok) throw new Error('Export unavailable or access denied.'); const blob = await response.blob(); const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = 'student-login.csv'; document.body.appendChild(link); link.click(); link.remove(); URL.revokeObjectURL(url); } catch (error) { alert(error.message || 'CSV export failed.'); } }} style={{ border: '1px solid #cbd5e1', background: '#fff', color: '#1e3a8a', borderRadius: 8, padding: '6px 9px', fontSize: 11, fontWeight: 800, cursor: 'pointer', whiteSpace: 'nowrap' }}>⇩ Export CSV</button>
              <h2 id="student-login-heading" style={{ color: '#172f68', fontSize: 18, fontWeight: 900, margin: 0 }}>Student Login / Registration</h2>
            </div>
            <span style={{ flexShrink: 0, background: '#dbeafe', color: '#1e40af', borderRadius: 999, padding: '4px 10px', fontSize: 12, fontWeight: 800 }}>
              {studentLoading ? '...' : studentProfiles.length}
            </span>
          </div>
          {renderRows(studentSource, studentProfiles, studentLoading, studentError, fetchStudentProfiles, 'अभी कोई Student Login profile नहीं मिली।')}
        </section>

        <section aria-labelledby="live-test-heading" style={cardStyle}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, marginBottom: 14 }}>
            <div style={{ display: 'grid', gap: 8, justifyItems: 'start' }}><button type="button" onClick={async () => { try { const response = await fetch('/api/admin/contact-export?source=live', { credentials: 'same-origin', cache: 'no-store' }); if (!response.ok) throw new Error('Export unavailable or access denied.'); const blob = await response.blob(); const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = 'live-test-students.csv'; document.body.appendChild(link); link.click(); link.remove(); URL.revokeObjectURL(url); } catch (error) { alert(error.message || 'CSV export failed.'); } }} style={{ border: '1px solid #cbd5e1', background: '#fff', color: '#1e3a8a', borderRadius: 8, padding: '6px 9px', fontSize: 11, fontWeight: 800, cursor: 'pointer', whiteSpace: 'nowrap' }}>⇩ Export CSV</button>
              <h2 id="live-test-heading" style={{ color: '#172f68', fontSize: 18, fontWeight: 900, margin: 0 }}>Live Test Registration</h2>
            </div>
            <span style={{ flexShrink: 0, background: '#dcfce7', color: '#166534', borderRadius: 999, padding: '4px 10px', fontSize: 12, fontWeight: 800 }}>
              {liveLoading ? '...' : liveRegistrations.length}
            </span>
          </div>
          {renderRows(liveSource, liveRegistrations, liveLoading, liveError, fetchLiveRegistrations, 'अभी कोई Live Test registration नहीं मिली।')}
        </section>
      </div>

      <div className="mobile-contact-flow">
        {mobileView.screen === 'home' && (
          <div className="mobile-landing">
            <button type="button" onClick={() => openMobileList(studentSource)} className="mobile-choice">
              <span>
                <strong>Student Login / Registration</strong>
                <small>Saved student profiles</small>
              </span>
              <b>{studentLoading ? '...' : studentProfiles.length}</b>
              <span aria-hidden="true">›</span>
            </button>
            <button type="button" onClick={() => openMobileList(liveSource)} className="mobile-choice">
              <span>
                <strong>Live Test Registration</strong>
                <small>Live Test registered students</small>
              </span>
              <b>{liveLoading ? '...' : liveRegistrations.length}</b>
              <span aria-hidden="true">›</span>
            </button>
          </div>
        )}

        {mobileView.screen === 'list' && (
          <section style={cardStyle}>
            <button type="button" onClick={() => setMobileView({ screen: 'home', source: null, studentId: null })} style={backButtonStyle}>← Back</button>
            <h2 style={{ color: '#172f68', fontSize: 18, fontWeight: 900, margin: '14px 0' }}>{mobileTitle}</h2>
            <ListStatus loading={mobileLoading} error={mobileError} count={mobileRecords.length} emptyText="कोई registration नहीं मिली।" onRetry={mobileRetry} />
            {!mobileLoading && !mobileError && mobileRecords.length > 0 && (
              <div style={{ display: 'grid', gap: 8 }}>
                {mobileRecords.map(student => (
                  <button
                    key={student.id}
                    type="button"
                    onClick={() => setMobileView(current => ({ ...current, screen: 'detail', studentId: student.id }))}
                    style={rowButtonStyle}
                  >
                    <strong style={{ fontSize: 14, overflowWrap: 'anywhere' }}>{displayValue(student.name)}</strong>
                    <span style={{ color: '#475569', fontSize: 13, textAlign: 'right' }}>{displayValue(student.city)}</span>
                  </button>
                ))}
              </div>
            )}
            <button type="button" onClick={mobileRetry} disabled={mobileLoading} style={retryButtonStyle}>Refresh List</button>
          </section>
        )}

        {mobileView.screen === 'detail' && selectedStudent && (
          <section style={cardStyle}>
            <button type="button" onClick={() => setMobileView(current => ({ ...current, screen: 'list', studentId: null }))} style={backButtonStyle}>← Back to list</button>
            <h2 style={{ color: '#172f68', fontSize: 18, fontWeight: 900, margin: '14px 0' }}>Student Information</h2>
            {mobileView.source === studentSource
              ? <StudentDetails student={selectedStudent} busy={actionBusy === `${mobileView.source}:${selectedStudent.id}`} feedback={actionFeedback} onBlock={() => handleStudentAction(mobileView.source, selectedStudent, 'toggle-block')} onDelete={() => handleStudentAction(mobileView.source, selectedStudent, 'delete')} />
              : <LiveDetails student={selectedStudent} busy={actionBusy === `${mobileView.source}:${selectedStudent.id}`} feedback={actionFeedback} onBlock={() => handleStudentAction(mobileView.source, selectedStudent, 'toggle-block')} onDelete={() => handleStudentAction(mobileView.source, selectedStudent, 'delete')} />}
          </section>
        )}
      </div>

      <style jsx>{`
        .desktop-contact-layout { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px; align-items: start; }
        .mobile-contact-flow { display: none; }
        .mobile-landing { display: grid; gap: 12px; }
        .mobile-choice { width: 100%; display: grid; grid-template-columns: minmax(0,1fr) auto auto; align-items: center; gap: 12px; padding: 18px; border: 1px solid #e2e8f0; border-radius: 14px; background: #fff; color: #172f68; text-align: left; cursor: pointer; box-shadow: 0 2px 8px rgba(15,23,42,0.04); }
        .mobile-choice strong { display: block; font-size: 15px; font-weight: 800; }
        .mobile-choice small { display: block; margin-top: 5px; color: #64748b; font-size: 12px; }
        .mobile-choice b { padding: 4px 9px; border-radius: 999px; background: #eff6ff; color: #1e40af; font-size: 12px; }
        @media (max-width: 767px) {
          .desktop-contact-layout, .desktop-source-note { display: none; }
          .mobile-contact-flow { display: block; }
        }
        @media (prefers-reduced-motion: reduce) {
          .mobile-choice { scroll-behavior: auto; }
        }
      `}</style>
    </div>
  )
}
