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

const studentRowStyle = {
  minWidth: 0,
  padding: 14,
  border: '1px solid #e2e8f0',
  borderRadius: 10,
  background: '#fff',
  display: 'grid',
  gap: 7,
}

const mutedStyle = { color: '#64748b', fontSize: 12, lineHeight: 1.5 }
const valueStyle = { color: '#334155', fontSize: 13, lineHeight: 1.55, overflowWrap: 'anywhere' }

function formatDate(value) {
  if (!value) return 'Not recorded'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? 'Not recorded' : date.toLocaleString('en-IN')
}

function Detail({ label, value }) {
  if (value === null || value === undefined || String(value).trim() === '') return null
  return (
    <div style={{ minWidth: 0 }}>
      <span style={{ ...mutedStyle, fontWeight: 700 }}>{label}: </span>
      <span style={valueStyle}>{String(value)}</span>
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

const retryButtonStyle = {
  marginTop: 8,
  padding: '7px 12px',
  border: '1px solid #cbd5e1',
  borderRadius: 8,
  background: '#fff',
  color: '#1e3a8a',
  fontSize: 12,
  fontWeight: 700,
  cursor: 'pointer',
}

export default function AdminContactsPage() {
  const [studentProfiles, setStudentProfiles] = useState([])
  const [studentLoading, setStudentLoading] = useState(true)
  const [studentError, setStudentError] = useState('')
  const [liveRegistrations, setLiveRegistrations] = useState([])
  const [liveLoading, setLiveLoading] = useState(true)
  const [liveError, setLiveError] = useState('')

  const fetchStudentProfiles = useCallback(async () => {
    setStudentLoading(true)
    setStudentError('')
    try {
      const { data, error } = await createClient()
        .from('users')
        .select('id,name,email,mobile,age,education,state,district,city,village,pincode,interested_jobs,created_at')
        .eq('role', 'student')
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
        .select('id,name,mobile,age,registered_at')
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

  return (
    <div style={{ width: '100%', maxWidth: 1440, margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 18 }}>
        <h1 style={pageTitle}>Student Registrations</h1>
        <span style={{ color: '#64748b', fontSize: 12 }}>Separate Supabase sources</span>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))', gap: 18, alignItems: 'start' }}>
        <section aria-labelledby="student-login-heading" style={cardStyle}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
            <div>
              <h2 id="student-login-heading" style={{ color: '#172f68', fontSize: 18, fontWeight: 900, margin: 0 }}>Student Login / Registration Students</h2>
              <p style={{ ...mutedStyle, marginTop: 5 }}>Public Student Login से बने saved student profiles.</p>
            </div>
            <span style={{ flexShrink: 0, background: '#dbeafe', color: '#1e40af', borderRadius: 999, padding: '4px 10px', fontSize: 12, fontWeight: 800 }}>
              {studentLoading ? '...' : studentProfiles.length}
            </span>
          </div>

          <ListStatus
            loading={studentLoading}
            error={studentError}
            count={studentProfiles.length}
            emptyText="अभी कोई Student Login profile नहीं मिली।"
            onRetry={fetchStudentProfiles}
          />

          {!studentLoading && !studentError && studentProfiles.length > 0 && (
            <div style={{ display: 'grid', gap: 10 }}>
              {studentProfiles.map(student => {
                const location = [student.village, student.city, student.district, student.state, student.pincode].filter(Boolean).join(', ')
                return (
                  <article key={student.id} style={studentRowStyle}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, flexWrap: 'wrap' }}>
                      <strong style={{ color: '#172f68', fontSize: 14, overflowWrap: 'anywhere' }}>{student.name || 'Name not recorded'}</strong>
                      <span style={{ color: '#166534', fontSize: 12, fontWeight: 700 }}>Age: {student.age ?? 'Not recorded'}</span>
                    </div>
                    <Detail label="Mobile" value={student.mobile} />
                    <Detail label="Email" value={student.email} />
                    <Detail label="Education" value={student.education} />
                    <Detail label="Location" value={location} />
                    <Detail label="Interested exams / jobs" value={student.interested_jobs} />
                    <p style={{ ...mutedStyle, margin: '2px 0 0' }}>Profile saved: {formatDate(student.created_at)}</p>
                  </article>
                )
              })}
            </div>
          )}
          <div style={{ marginTop: 14 }}>
            <button type="button" onClick={fetchStudentProfiles} disabled={studentLoading} style={retryButtonStyle}>Refresh Student List</button>
          </div>
        </section>

        <section aria-labelledby="live-test-heading" style={cardStyle}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
            <div>
              <h2 id="live-test-heading" style={{ color: '#172f68', fontSize: 18, fontWeight: 900, margin: 0 }}>Live Test Registered Students</h2>
              <p style={{ ...mutedStyle, marginTop: 5 }}>केवल Live Test registration source के records.</p>
            </div>
            <span style={{ flexShrink: 0, background: '#dcfce7', color: '#166534', borderRadius: 999, padding: '4px 10px', fontSize: 12, fontWeight: 800 }}>
              {liveLoading ? '...' : liveRegistrations.length}
            </span>
          </div>

          <ListStatus
            loading={liveLoading}
            error={liveError}
            count={liveRegistrations.length}
            emptyText="अभी कोई Live Test registration नहीं मिली।"
            onRetry={fetchLiveRegistrations}
          />

          {!liveLoading && !liveError && liveRegistrations.length > 0 && (
            <div style={{ display: 'grid', gap: 10 }}>
              {liveRegistrations.map(student => (
                <article key={student.id} style={studentRowStyle}>
                  <strong style={{ color: '#172f68', fontSize: 14, overflowWrap: 'anywhere' }}>{student.name || 'Name not recorded'}</strong>
                  <Detail label="Mobile Number" value={student.mobile} />
                  <Detail label="Age" value={student.age ?? 'Not recorded'} />
                  <p style={{ ...mutedStyle, margin: '2px 0 0' }}>Registered: {formatDate(student.registered_at)}</p>
                </article>
              ))}
            </div>
          )}
          <div style={{ marginTop: 14 }}>
            <button type="button" onClick={fetchLiveRegistrations} disabled={liveLoading} style={retryButtonStyle}>Refresh Live Test List</button>
          </div>
        </section>
      </div>
    </div>
  )
}
