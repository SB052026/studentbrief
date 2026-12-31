'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import Link from 'next/link'
import Navbar from '@/components/layout/Navbar'
import PDFDownload from '@/components/PDFDownload'
import Footer from '@/components/layout/Footer'
import EmptyState from '@/components/ui/EmptyState'

export default function PypPage() {
  const [papers, setPapers] = useState([])
  const [loading, setLoading] = useState(true)
  const [sourceRows, setSourceRows] = useState([])
  const [examFilter, setExamFilter] = useState('')
  const [yearFilter, setYearFilter] = useState('')
  const [shiftFilter, setShiftFilter] = useState('')

  useEffect(() => {
    async function fetchPapers() {
      const supabase = createClient()
      const { data } = await supabase
        .from('pyp')
        .select('*')
        .order('year', { ascending: false })
      setPapers(data || [])
      const { data: sourceData } = await supabase.from('guest_pyp_questions').select('pyp_id,exam,year,shift')
      setSourceRows(sourceData || [])
      setLoading(false)
    }
    fetchPapers()
  }, [])

  const exams = [...new Set(sourceRows.map(row => row.exam).filter(Boolean))].sort()
  const years = [...new Set(sourceRows.map(row => row.year).filter(Boolean))].sort((a,b) => String(b).localeCompare(String(a)))
  const shifts = [...new Set(sourceRows.map(row => row.shift).filter(Boolean))].sort()
  const filteredPapers = papers.filter(paper => {
    const rows = sourceRows.filter(row => row.pyp_id === paper.id)
    return (!examFilter || rows.some(row => row.exam === examFilter) || paper.exam_name === examFilter)
      && (!yearFilter || rows.some(row => String(row.year || '') === yearFilter) || String(paper.year || '') === yearFilter)
      && (!shiftFilter || rows.some(row => row.shift === shiftFilter))
  })

  return (
    <div className="page-wrapper">
      <Navbar />
      <main className="sb-assessment-list" style={{ flex: 1, maxWidth: '900px', margin: '0 auto', width: '100%', padding: '1.5rem 1rem' }}>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 900, color: '#172f68', marginBottom: '0.25rem' }}>Previous Year Papers</h1>
        <p style={{ color: '#64748b', fontSize: 13, marginBottom: 18 }}>Choose a previous-year paper and start your practice.</p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(160px,1fr))', gap: 8, marginBottom: 16 }}>
          <select aria-label="Filter by exam" value={examFilter} onChange={e => setExamFilter(e.target.value)} style={{ padding: 9, border: '1px solid #cbd5e1', borderRadius: 8, background: '#fff', color: '#172f68' }}><option value="">All Exams</option>{exams.map(value => <option key={value}>{value}</option>)}</select>
          <select aria-label="Filter by year" value={yearFilter} onChange={e => setYearFilter(e.target.value)} style={{ padding: 9, border: '1px solid #cbd5e1', borderRadius: 8, background: '#fff', color: '#172f68' }}><option value="">All Years</option>{years.map(value => <option key={value}>{value}</option>)}</select>
          <select aria-label="Filter by shift" value={shiftFilter} onChange={e => setShiftFilter(e.target.value)} style={{ padding: 9, border: '1px solid #cbd5e1', borderRadius: 8, background: '#fff', color: '#172f68' }}><option value="">All Shifts</option>{shifts.map(value => <option key={value}>{value}</option>)}</select>
        </div>
        {loading ? (
          <div style={{ textAlign: 'center', padding: '3rem' }}>
            <div className="loader" style={{ margin: '0 auto' }}></div>
          </div>
        ) : filteredPapers.length > 0 ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(240px,1fr))', gap: 12 }}>
            {filteredPapers.map((paper) => (
              <div key={paper.id} style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 12, padding: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1rem' }}>
                  <div>
                    <span style={{ color: '#c2410c', fontSize: 11, fontWeight: 900, textTransform: 'uppercase' }}>Previous Year Paper</span>
                    <h2 style={{ color: '#172f68', fontSize: 16, fontWeight: 900, marginTop: 5 }}>{paper.exam_name}</h2>
                    <p style={{ color: '#64748b', fontSize: 12, marginTop: 4 }}>{paper.year || 'Year not specified'} · {paper.duration_minutes || 90} minutes</p>
                  </div>
                  <span style={{ fontSize: '2rem' }}></span>
                </div>
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <Link href={`/dashboard/pyp/${paper.id}/instructions`} style={{ flex: 1, display: 'block', textAlign: 'center', background: '#172f68', color: '#172f68', padding: '9px 14px', borderRadius: 8, fontWeight: 800, fontSize: 13, textDecoration: 'none' }}>
                     Practice करो
                  </Link>
                  {paper.file_url ? (
                    <a href={paper.file_url} target="_blank" rel="noopener noreferrer" style={{ flex: 1, display: 'block', textAlign: 'center', background: '#f1f5f9', color: 'white', padding: '10px', borderRadius: '10px', fontWeight: 700, fontSize: '0.82rem', textDecoration: 'none' }}>
                       Download PDF
                    </a>
                  ) : (
                    <div style={{ flex: 1, textAlign: 'center', background: '#F8F5FB', color: '#94a3b8', padding: '10px', borderRadius: '10px', fontSize: '0.82rem' }}>
                      PDF Coming Soon
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState title="Koi paper nahi mila" description="Selected exam, year aur shift ke liye paper available nahi hai" icon="" />
        )}
      </main>
      <Footer />
    </div>
  )
}
