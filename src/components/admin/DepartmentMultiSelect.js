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
      const { data, error } = await createClient().from('job_categories').select('id, name').order('name')
      if (!active) return
      if (error) setLoadError(error.message)
      else setDepartments(data || [])
      setLoading(false)
    }
    loadDepartments()
    return () => { active = false }
  }, [])

  const selected = Array.isArray(value) ? value : []
  return (
    <fieldset style={{ border: '1px solid #dbe3ef', borderRadius: '10px', padding: '12px', margin: '0 0 12px', minWidth: 0 }}>
      <legend style={{ fontSize: '.75rem', fontWeight: 700, color: '#475569', padding: '0 5px' }}>Departments * (multiple select allowed)</legend>
      {loading ? <p style={{ fontSize: '.75rem', color: '#64748b' }}>Departments load ho rahe hain...</p> : null}
      {loadError ? <p role="alert" style={{ fontSize: '.75rem', color: '#b91c1c' }}>Departments load nahi hue: {loadError}</p> : null}
      {!loading && !loadError && departments.length === 0 ? <p style={{ fontSize: '.75rem', color: '#64748b' }}>No departments found.</p> : null}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 190px), 1fr))', gap: '8px 12px', maxHeight: '220px', overflowY: 'auto' }}>
        {departments.map((department) => (
          <label key={department.id} style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', color: '#334155', fontSize: '.78rem', lineHeight: 1.4 }}>
            <input type="checkbox" checked={selected.includes(department.id)} onChange={(event) => {
              const next = event.target.checked ? [...new Set([...selected, department.id])] : selected.filter((id) => id !== department.id)
              onChange(next)
            }} style={{ marginTop: '2px', accentColor: '#1a3c8f' }} />
            <span>{department.name}</span>
          </label>
        ))}
      </div>
      <p style={{ fontSize: '.68rem', color: '#64748b', marginTop: '8px' }}>{selected.length} department(s) selected. Same resource har selected department mein dikhega.</p>
    </fieldset>
  )
}
