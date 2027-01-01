'use client'

import { useEffect, useState } from 'react'

const cellStyle = {
  padding: '11px 12px',
  borderBottom: '1px solid #e2e8f0',
  color: '#334155',
  fontSize: 13,
  textAlign: 'left',
  whiteSpace: 'nowrap',
}

export default function LoginRegisteredStudentsPage() {
  const [students, setStudents] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    fetch('/api/admin/contact-export?source=student&format=json', {
      method: 'GET',
      credentials: 'same-origin',
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    })
      .then(async response => {
        const result = await response.json().catch(() => ({}))
        if (!response.ok || !result.ok) throw new Error(result.error || 'Student list could not be loaded.')
        return result.students || []
      })
      .then(rows => { if (active) setStudents(rows) })
      .catch(() => { if (active) setError('Login / Registered student records could not be loaded. Check admin access or connection.') })
      .finally(() => { if (active) setLoading(false) })

    return () => { active = false }
  }, [])

  return (
    <main style={{ maxWidth: 1200, margin: '0 auto', width: '100%', color: '#172f68' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 18 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 23, fontWeight: 900 }}>Login &amp; Registered Student List</h1>
          <p style={{ margin: '5px 0 0', color: '#64748b', fontSize: 13 }}>
            {loading ? 'Loading registered students…' : error ? 'Student records unavailable' : students.length + ' registered students'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => { window.location.assign('/api/admin/contact-export?source=student') }}
          disabled={loading || Boolean(error) || students.length === 0}
          style={{ border: 0, borderRadius: 8, padding: '10px 15px', background: '#172f68', color: '#fff', fontWeight: 800, cursor: 'pointer', opacity: loading || error || !students.length ? 0.55 : 1 }}
        >
          Export CSV
        </button>
      </header>

      {loading && <p role="status" style={{ padding: 18, color: '#64748b' }}>Loading registered students…</p>}
      {error && <p role="alert" style={{ padding: 14, borderRadius: 8, background: '#fef2f2', color: '#991b1b', fontSize: 13 }}>{error}</p>}
      {!loading && !error && students.length === 0 && <p style={{ padding: 18, background: '#fff', border: '1px solid #e2e8f0', borderRadius: 10, color: '#64748b' }}>No Login / Registered students found.</p>}

      {!loading && !error && students.length > 0 && (
        <div style={{ overflowX: 'auto', background: '#fff', border: '1px solid #e2e8f0', borderRadius: 12 }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 620 }}>
            <thead>
              <tr style={{ background: '#f8fafc' }}>
                {['Student Name', 'Mobile Number', 'City', 'Age'].map(label => (
                  <th key={label} scope="col" style={{ ...cellStyle, color: '#172f68', fontWeight: 900 }}>{label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {students.map(student => (
                <tr key={student.id}>
                  <td style={cellStyle}>{student.name || '—'}</td>
                  <td style={cellStyle}>{student.mobile || '—'}</td>
                  <td style={cellStyle}>{student.city || '—'}</td>
                  <td style={cellStyle}>{student.age ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  )
}
