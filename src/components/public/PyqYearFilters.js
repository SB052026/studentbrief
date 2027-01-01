'use client'

import { useRouter } from 'next/navigation'

export default function PyqYearFilters({ root, categorySlug, examSlug, departments = [], exams = [], years = [], shifts = [], selectedYear = '', selectedShift = '' }) {
  const router = useRouter()
  function update(key, value) {
    if (key === 'department') {
      if (value) router.push('/pyqs/' + encodeURIComponent(value))
      return
    }
    if (key === 'exam') {
      if (value) router.push(root.replace('/' + encodeURIComponent(examSlug), '/' + encodeURIComponent(value)) + '/year-wise')
      return
    }
    const query = new URLSearchParams()
    if (key === 'year' ? value : selectedYear) query.set('year', key === 'year' ? value : selectedYear)
    if (key === 'shift' ? value : selectedShift) query.set('shift', key === 'shift' ? value : selectedShift)
    router.push(root + '/year-wise' + (query.size ? '?' + query.toString() : ''))
  }
  const style = { width: '100%', minWidth: 0, border: '1px solid #d7dce5', borderRadius: 8, padding: '9px 10px', background: '#fff', color: '#243247', fontSize: 13 }
  return <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(155px,1fr))', gap: 10, padding: 12, border: '1px solid #e5e7eb', borderRadius: 12, marginBottom: 14, background: '#fff' }}>
    <label style={{ fontSize: 11, fontWeight: 700, color: '#475569' }}>Department<select style={style} value={categorySlug} onChange={e => update('department', e.target.value)}>{departments.map(item => <option key={item.slug} value={item.slug}>{item.label}</option>)}</select></label>
    <label style={{ fontSize: 11, fontWeight: 700, color: '#475569' }}>Exam Name<select style={style} value={examSlug} onChange={e => update('exam', e.target.value)}>{exams.map(item => <option key={item.slug} value={item.slug}>{item.name}</option>)}</select></label>
    <label style={{ fontSize: 11, fontWeight: 700, color: '#475569' }}>Year<select style={style} value={selectedYear} onChange={e => update('year', e.target.value)}><option value="">All years</option>{years.map(value => <option key={value} value={value}>{value}</option>)}</select></label>
    <label style={{ fontSize: 11, fontWeight: 700, color: '#475569' }}>Shift<select style={style} value={selectedShift} onChange={e => update('shift', e.target.value)}><option value="">All shifts</option>{shifts.map(value => <option key={value} value={value}>{value}</option>)}</select></label>
  </div>
}
