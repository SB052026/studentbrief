'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

export default function DepartmentMultiSelect({ value = [], onChange }) {
  const [departments, setDepartments] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  useEffect(() => {
    let active = true

    async function loadDepartments() {
      const { data, error } = await createClient()
        .from('job_categories')
        .select('id, name')
        .order('name')

      if (!active) return
      if (error) setLoadError(error.message)
      else setDepartments(data || [])
      setLoading(false)
    }

    loadDepartments()
    return () => { active = false }
  }, [])

  const selected = Array.isArray(value) ? value : []
  const selectedNames = departments
    .filter((department) => selected.includes(department.id))
    .map((department) => department.name)
  const summary = selectedNames.length === 0
    ? 'Select departments'
    : selectedNames.length <= 2
      ? selectedNames.join(', ')
      : `${selectedNames.length} departments selected`

  return (
    <fieldset style={{ border: '1px solid #dbe3ef', borderRadius: '10px', padding: '12px', margin: '0 0 12px', minWidth: 0 }}>
      <legend style={{ fontSize: '.75rem', fontWeight: 700, color: '#475569', padding: '0 5px' }}>
        Departments * (multiple select allowed)
      </legend>

      {loading ? <p style={{ fontSize: '.75rem', color: '#64748b' }}>Departments load ho rahe hain...</p> : null}
      {loadError ? <p role="alert" style={{ fontSize: '.75rem', color: '#b91c1c' }}>Departments load nahi hue: {loadError}</p> : null}
      {!loading && !loadError && departments.length === 0 ? <p style={{ fontSize: '.75rem', color: '#64748b' }}>No departments found.</p> : null}

      {!loading && !loadError && departments.length > 0 ? (
        <details>
          <summary
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
              minHeight: '40px',
              padding: '9px 12px',
              border: '1px solid #cbd5e1',
              borderRadius: '8px',
              background: '#fff',
              color: '#334155',
              fontSize: '.8rem',
              cursor: 'pointer',
              listStylePosition: 'inside',
            }}
          >
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{summary}</span>
            <span aria-hidden="true" style={{ color: '#64748b', flexShrink: 0 }}>▾</span>
          </summary>

          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 190px), 1fr))',
            gap: '9px 12px',
            maxHeight: '220px',
            overflowY: 'auto',
            padding: '12px',
            marginTop: '6px',
            border: '1px solid #e2e8f0',
            borderRadius: '8px',
            background: '#fff',
          }}>
            {departments.map((department) => (
              <label key={department.id} style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', color: '#334155', fontSize: '.78rem', lineHeight: 1.4 }}>
                <input
                  type="checkbox"
                  checked={selected.includes(department.id)}
                  onChange={(event) => {
                    const next = event.target.checked
                      ? [...new Set([...selected, department.id])]
                      : selected.filter((id) => id !== department.id)
                    onChange(next)
                  }}
                  style={{ marginTop: '2px', accentColor: '#1a3c8f' }}
                />
                <span>{department.name}</span>
              </label>
            ))}
          </div>
        </details>
      ) : null}

      <p style={{ fontSize: '.68rem', color: '#64748b', marginTop: '8px' }}>
        {selected.length} department(s) selected. Same resource har selected department mein dikhega.
      </p>
    </fieldset>
  )
}
