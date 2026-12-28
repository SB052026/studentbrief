'use client'

import { useState, useEffect, useMemo, useRef } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { useUser } from '@/components/UserProvider'

const SEARCH_SYNONYMS = {
  'sarkari naukri': 'government job govt jobs naukri rojgar vacancy bharti सरकारी नौकरी',
  'naukri': 'job jobs govt government sarkari rojgar vacancy नौकरी रोजगार',
  'job': 'jobs naukri sarkari rojgar vacancy नौकरी',
  'jobs': 'job naukri sarkari vacancy नौकरी',
  'rojgar': 'employment job jobs naukri government रोजगार',
  'vacancy': 'job jobs bharti naukri रिक्ति',
  'pariksha': 'exam test परीक्षा',
  'exam': 'pariksha test परीक्षा',
  'result': 'results parinam natija परिणाम',
  'parinam': 'result results natija परिणाम',
  'admit card': 'hall ticket pravesh patra प्रवेश पत्र',
  'pravesh patra': 'admit card hall ticket प्रवेश पत्र',
  'answer key': 'answerkey uttar kunji उत्तर कुंजी',
  'uttar kunji': 'answer key answerkey उत्तर कुंजी',
  'syllabus': 'pathyakram पाठ्यक्रम',
  'pathyakram': 'syllabus पाठ्यक्रम',
  'mock test': 'practice test online test abhyas pariksha मॉक टेस्ट',
  'previous year paper': 'pyq pyp previous year question paper पिछले वर्ष के प्रश्न पत्र',
  'pyq': 'pyp previous year paper previous year question paper',
  'live test': 'online exam live परीक्षा',
  'नौकरी': 'job jobs govt government sarkari naukri',
  'सरकारी नौकरी': 'government job govt jobs sarkari naukri',
  'परीक्षा': 'exam test pariksha',
  'परिणाम': 'result results parinam',
  'प्रवेश पत्र': 'admit card hall ticket',
  'उत्तर कुंजी': 'answer key answerkey',
  'पाठ्यक्रम': 'syllabus pathyakram',
  'मॉक टेस्ट': 'mock test practice test',
  'पिछले वर्ष के प्रश्न पत्र': 'previous year paper pyq pyp',
}

function normalizeSearchText(value = '') {
  return String(value)
    .normalize('NFKC')
    .toLocaleLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function editDistanceWithinTwo(left, right) {
  if (left === right) return 0
  if (Math.abs(left.length - right.length) > 2) return 3

  let previous = Array.from({ length: right.length + 1 }, (_, i) => i)
  for (let i = 1; i <= left.length; i += 1) {
    const current = [i]
    let rowMinimum = i
    for (let j = 1; j <= right.length; j += 1) {
      const cost = left[i - 1] === right[j - 1] ? 0 : 1
      current[j] = Math.min(
        current[j - 1] + 1,
        previous[j] + 1,
        previous[j - 1] + cost
      )
      rowMinimum = Math.min(rowMinimum, current[j])
    }
    if (rowMinimum > 2) return 3
    previous = current
  }
  return previous[right.length]
}

function scoreSearchItem(item, query) {
  const title = normalizeSearchText(item.title)
  const content = normalizeSearchText(item.search_text)
  const aliases = normalizeSearchText(item.aliases)
  const searchable = `${title} ${content} ${aliases}`
  const searchableWords = new Set(searchable.split(' ').filter(Boolean))
  const queryTokens = query.split(' ').filter(Boolean)
  let score = 0

  // Every typed token must match; prevents broad partial matches such as
  // showing SSC-only items for the more specific query "SSC CGL".
  const tokenMatches = queryTokens.every(token => {
    if (searchableWords.has(token)) return true
    const tokenExpansion = SEARCH_SYNONYMS[token]
    if (tokenExpansion && tokenExpansion.split(' ').some(word => searchableWords.has(word))) return true
    const threshold = token.length >= 7 ? 2 : token.length >= 4 ? 1 : 0
    if (!threshold) return false
    for (const word of searchableWords) {
      if (Math.abs(word.length - token.length) <= threshold &&
          editDistanceWithinTwo(token, word) <= threshold) return true
    }
    return false
  })
  if (!tokenMatches) return 0

  if (title === query) score += 140
  else if (title.startsWith(query)) score += 115
  else if (title.includes(query)) score += 95
  if (content.includes(query)) score += 55
  if (aliases.includes(query)) score += 45

  const expandedTokens = new Set(queryTokens)
  for (const [phrase, expansion] of Object.entries(SEARCH_SYNONYMS)) {
    if (query.includes(phrase)) {
      expansion.split(' ').forEach(token => expandedTokens.add(token))
    }
  }
  queryTokens.forEach(token => {
    const expansion = SEARCH_SYNONYMS[token]
    if (expansion) expansion.split(' ').forEach(word => expandedTokens.add(word))
  })

  for (const token of expandedTokens) {
    if (!token || token.length < 2) continue
    if (searchableWords.has(token)) {
      score += queryTokens.includes(token) ? 18 : 5
      continue
    }
    if (token.length < 4) continue
    const threshold = token.length >= 7 ? 2 : 1
    for (const word of searchableWords) {
      if (Math.abs(word.length - token.length) > threshold) continue
      if (editDistanceWithinTwo(token, word) <= threshold) {
        score += queryTokens.includes(token) ? 10 : 3
        break
      }
    }
  }

  return score
}

export default function Navbar() {
  const { user, dbUser, signOut } = useUser()
  const [loggingOut, setLoggingOut] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const searchInputRef = useRef(null)
  const [searchIndex, setSearchIndex] = useState([])
  const [searchRoutes, setSearchRoutes] = useState({})
  const [searchLoaded, setSearchLoaded] = useState(false)
  const [searchError, setSearchError] = useState(false)
  const [searching, setSearching] = useState(false)
  const [siteSettings, setSiteSettings] = useState({ logo_url: '', logo_size: '38', slogan: 'Every Student Deserves to Excel' })

  async function handleStudentLogout() {
    if (loggingOut) return
    setLoggingOut(true)
    try { await signOut(); window.location.replace('/') }
    catch { setLoggingOut(false) }
  }

  useEffect(() => {
    async function fetchSiteSettings() {
      try {
        const cached = sessionStorage.getItem('sb_site_settings')
        const cachedTime = sessionStorage.getItem('sb_cache_time')
        const cacheValid = cachedTime && (Date.now() - parseInt(cachedTime)) < 30 * 60 * 1000
        if (cached && cacheValid) {
          setSiteSettings(prev => ({ ...prev, ...JSON.parse(cached) }))
          return
        }
        const supabase = createClient()
        const { data } = await supabase.from('site_settings').select('*')
        const obj = {}
        data?.forEach(s => { obj[s.key] = s.value })
        sessionStorage.setItem('sb_site_settings', JSON.stringify(obj))
        sessionStorage.setItem('sb_cache_time', Date.now().toString())
        setSiteSettings(prev => ({ ...prev, ...obj }))
      } catch(e) {}
    }
    fetchSiteSettings()
  }, [])

  useEffect(() => {
    if (!searchOpen) return
    let active = true

    async function loadSearchIndex() {
      setSearching(true)
      setSearchLoaded(false)
      setSearchError(false)
      try {
        const supabase = createClient()
        const pageSize = 500
        const allRows = []
        let offset = 0

        while (active) {
          const { data, error } = await supabase
            .from('search_index')
            .select('id,title,type,section,search_text,aliases')
            .order('title', { ascending: true })
            .range(offset, offset + pageSize - 1)

          if (error) throw error
          allRows.push(...(data || []))
          if (!data || data.length < pageSize) break
          offset += pageSize
        }

        // Resolve hierarchy IDs once so taxonomy search results open their exact page.
        const [
          { data: jobCategories },
          { data: syllabusRows },
          { data: mockSubcategories },
          { data: mockTopics },
          { data: mockSections },
          { data: mockSubsections },
        ] = await Promise.all([
          supabase.from('job_categories').select('slug'),
          supabase.from('syllabus').select('id,exam_slug'),
          supabase.from('mock_subcategories').select('id,category_id'),
          supabase.from('mock_topics').select('id,subject_id'),
          supabase.from('mock_sections').select('id,topic_id'),
          supabase.from('mock_subsections').select('id,section_id'),
        ])

        const categorySlugs = (jobCategories || []).map(row => row.slug).filter(Boolean)
        const syllabusRoutes = Object.fromEntries((syllabusRows || []).map(row => {
          const examSlug = String(row.exam_slug || '').toLowerCase()
          const categorySlug = categorySlugs
            .filter(slug => examSlug.startsWith(`${String(slug).toLowerCase()}__`) || examSlug.startsWith(`${String(slug).toLowerCase()}_`))
            .sort((a, b) => String(b).length - String(a).length)[0]
          return [row.id, categorySlug ? `/syllabus-explorer/${encodeURIComponent(categorySlug)}/${row.id}` : '/syllabus-explorer']
        }))

        const subcategoryRoutes = Object.fromEntries((mockSubcategories || []).map(row => [
          row.id,
          row.category_id ? `/dashboard/mock-test/category/${row.category_id}/${row.id}` : '/dashboard/mock-test',
        ]))
        const topicById = new Map((mockTopics || []).map(row => [row.id, row]))
        const sectionById = new Map((mockSections || []).map(row => [row.id, row]))
        const topicRoutes = Object.fromEntries((mockTopics || []).map(row => [
          row.id,
          row.subject_id ? `/dashboard/subject-mock/${row.subject_id}/${row.id}` : '/dashboard/subject-mock',
        ]))
        const sectionRoutes = Object.fromEntries((mockSections || []).map(row => {
          const topic = topicById.get(row.topic_id)
          return [row.id, topic?.subject_id
            ? `/dashboard/subject-mock/${topic.subject_id}/${row.topic_id}/${row.id}`
            : '/dashboard/subject-mock']
        }))
        const subsectionRoutes = Object.fromEntries((mockSubsections || []).map(row => {
          const section = sectionById.get(row.section_id)
          const topic = section ? topicById.get(section.topic_id) : null
          return [row.id, topic?.subject_id
            ? `/dashboard/subject-mock/${topic.subject_id}/${section.topic_id}/${row.section_id}/${row.id}`
            : '/dashboard/subject-mock']
        }))

        if (active) {
          setSearchIndex(allRows)
          const resolvedRoutes = {
            syllabus: syllabusRoutes,
            mock_subcategory: subcategoryRoutes,
            mock_topic: topicRoutes,
            mock_section: sectionRoutes,
            mock_subsection: subsectionRoutes,
          }
          setSearchRoutes(resolvedRoutes)
          try {
            sessionStorage.setItem('sb_public_search_index_v1', JSON.stringify(allRows))
            sessionStorage.setItem('sb_public_search_routes_v1', JSON.stringify(resolvedRoutes))
          } catch (error) {}
        }
      } catch (error) {
        if (active) {
          try {
            const cached = JSON.parse(sessionStorage.getItem('sb_public_search_index_v1') || 'null')
            const cachedRoutes = JSON.parse(sessionStorage.getItem('sb_public_search_routes_v1') || 'null')
            if (Array.isArray(cached) && cached.length) {
              setSearchIndex(cached)
              if (cachedRoutes && typeof cachedRoutes === 'object') setSearchRoutes(cachedRoutes)
            } else setSearchError(true)
          } catch (cacheError) {
            setSearchError(true)
          }
        }
      } finally {
        if (active) {
          setSearchLoaded(true)
          setSearching(false)
        }
      }
    }

    loadSearchIndex()
    return () => { active = false }
  }, [searchOpen])

  function handleSearch(query) {
    const clean = query.replace(/[\u0000-\u001F\u007F]/g, '').slice(0, 100)
    setSearchQuery(clean)
  }

  const searchResults = useMemo(() => {
    const query = normalizeSearchText(searchQuery)
    if (query.length < 2 || !searchIndex.length) return []

    const seen = new Set()
    return searchIndex
      .map(item => ({ item, score: scoreSearchItem(item, query) }))
      .filter(entry => entry.score > 0)
      .sort((a, b) => b.score - a.score || String(a.item.title).localeCompare(String(b.item.title)))
      .map(entry => entry.item)
      .filter(item => {
        // Deduplicate repeated index rows without merging distinct content types.
        const key = `${item.type}:${item.id}`
        if (seen.has(key)) return false
        seen.add(key)
        return true
      })
  }, [searchQuery, searchIndex])

  function getSearchLink(item) {
    if (item.type === 'job') return `/jobs-explorer/${item.id}`
    if (item.type === 'result') return `/results-explorer/${item.id}`
    if (item.type === 'answerkey') return `/answerkey-explorer/${item.id}`
    if (item.type === 'admitcard') return `/admitcard-explorer/${item.id}`
    if (item.type === 'mock_test') return `/dashboard/mock-test/${item.id}`
    if (item.type === 'pyp') return '/pyqs'
    if (item.type === 'syllabus') return searchRoutes.syllabus?.[item.id] || '/syllabus-explorer'
    if (item.type === 'live_test') return '/live-test'
    if (item.type === 'article') return '/'
    if (item.type === 'career') return '/careers'
    if (item.type === 'faq') return '/contact'
    if (item.type === 'exam' || item.type === 'job_category') return '/jobs'
    if (item.type === 'result_category') return '/results'
    if (item.type === 'answerkey_category') return '/answerkey'
    if (item.type === 'admitcard_category') return '/admitcard'
    if (item.type === 'mock_category') return `/dashboard/mock-test/category/${item.id}`
    if (item.type === 'mock_subcategory') return searchRoutes.mock_subcategory?.[item.id] || '/dashboard/mock-test'
    if (item.type === 'mock_subject') return `/dashboard/subject-mock/${item.id}`
    if (item.type === 'mock_topic') return searchRoutes.mock_topic?.[item.id] || '/dashboard/subject-mock'
    if (item.type === 'mock_section') return searchRoutes.mock_section?.[item.id] || '/dashboard/subject-mock'
    if (item.type === 'mock_subsection') return searchRoutes.mock_subsection?.[item.id] || '/dashboard/subject-mock'
    return '/'
  }

  function getTypeIcon(type) {
    const initials = { job: 'J', result: 'R', answerkey: 'A', admitcard: 'A', syllabus: 'S', mock_test: 'M', pyp: 'P', live_test: 'L', article: 'U', career: 'C', faq: 'F', exam: 'E', job_category: 'J', result_category: 'R', answerkey_category: 'A', admitcard_category: 'A', mock_category: 'M', mock_subcategory: 'M', mock_subject: 'S', mock_topic: 'T', mock_section: 'S', mock_subsection: 'S' }
    return initials[type] || 'R'
  }

  function getTypeLabel(type) {
    const labels = { job: 'Job', result: 'Result', answerkey: 'Answer Key', admitcard: 'Admit Card', syllabus: 'Syllabus', mock_test: 'Mock Test', pyp: 'PYP', live_test: 'Live Test', article: 'Latest Update', career: 'Career', faq: 'FAQ', exam: 'Exam', job_category: 'Job Category', result_category: 'Result Category', answerkey_category: 'Answer Key Category', admitcard_category: 'Admit Card Category', mock_category: 'Mock Test Category', mock_subcategory: 'Mock Test Category', mock_subject: 'Mock Test Subject', mock_topic: 'Mock Test Topic', mock_section: 'Mock Test Section', mock_subsection: 'Mock Test Section' }
    return labels[type] || type
  }

  const menuLink = {
    color: 'rgba(255,255,255,0.85)', textDecoration: 'none',
    fontSize: '0.9rem', fontWeight: 500, padding: '10px 12px', borderRadius: '8px',
  }

  return (
    <nav style={{ background: 'rgba(38,7,95,0.97)', backdropFilter: 'blur(12px)', borderBottom: '1px solid rgba(255,255,255,0.1)', position: 'sticky', top: 0, zIndex: 50 }}>
      <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '0 10px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: '56px', boxSizing: 'border-box' }}>
        <Link href="/" style={{ textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0, overflow: 'hidden' }}>
          <img src={siteSettings.logo_url || '/logo.png'} alt="StudentBrief" style={{ borderRadius: '8px', objectFit: 'cover', display: 'block', width: '36px', height: '36px', flexShrink: 0 }} />
          <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.15, overflow: 'hidden' }}>
            <span style={{ fontSize: '1.05rem', fontWeight: 900, color: 'white', whiteSpace: 'nowrap' }}>Student<span style={{ color: '#F4640B' }}>Brief</span></span>
            <span style={{ fontSize: '0.5rem', color: 'rgba(191,219,254,0.85)', fontWeight: 500, whiteSpace: 'nowrap' }}>Every Student Deserves to Excel</span>
          </div>
        </Link>

        <div style={{ display: 'flex', alignItems: 'center', gap: '2px', flexShrink: 0 }}>
          <button aria-label={searchOpen ? 'Close search' : 'Open search'} onClick={() => {
            setSearchOpen(prev => !prev)
            setSearchQuery('')
            setSearchIndex([])
            setSearchLoaded(false)
            setSearchError(false)
          }} style={{ background: 'none', border: 'none', color: 'white', width: '38px', height: '38px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></svg>
          </button>
          <button onClick={() => setMenuOpen(!menuOpen)} style={{ background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.2)', color: 'white', width: '40px', height: '40px', borderRadius: '10px', cursor: 'pointer', fontSize: '1.1rem', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            {menuOpen ? '✕' : '☰'}
          </button>
        </div>
      </div>

      {searchOpen && (
        <div style={{ background: 'white', padding: '0.75rem 1rem', position: 'fixed', top: '56px', left: 0, right: 0, zIndex: 9999, boxShadow: '0 4px 20px rgba(0,0,0,0.15)' }}>
          <div style={{ position: 'relative', maxWidth: '600px', margin: '0 auto' }}>
            <input
              ref={searchInputRef}
              autoFocus
              value={searchQuery}
              onChange={e => handleSearch(e.target.value)}
              placeholder="Search jobs, results, mock tests..."
              aria-label="Search public website content"
              style={{ width: '100%', padding: '10px 48px 10px 16px', borderRadius: '12px', border: '2px solid #1a3c8f', fontSize: '0.9rem', fontFamily: 'Poppins, sans-serif', outline: 'none', boxSizing: 'border-box' }}
            />
            {searchQuery.length > 0 ? (
              <button
                type="button"
                aria-label="Clear search"
                title="Clear search"
                onMouseDown={event => event.preventDefault()}
                onClick={() => {
                  setSearchQuery('')
                  searchInputRef.current?.focus()
                }}
                style={{ position: 'absolute', right: '8px', top: '50%', transform: 'translateY(-50%)', width: '30px', height: '30px', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0, border: 0, borderRadius: '50%', background: 'transparent', color: '#64748b', cursor: 'pointer' }}
              >
                <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
              </button>
            ) : null}
            {searching ? <span role="status" style={{ position: 'absolute', right: searchQuery.length > 0 ? '44px' : '12px', top: '50%', transform: 'translateY(-50%)', color: '#64748b', fontSize: '.72rem' }}>Loading</span> : null}
          </div>

          {searchQuery.length >= 2 && searchLoaded && !searchError && searchResults.length > 0 && (
            <div style={{ maxWidth: '600px', margin: '0.5rem auto 0', maxHeight: '60vh', overflowY: 'auto', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
              {searchResults.map(item => (
                <Link key={`${item.type}-${item.id}`} href={getSearchLink(item)} onClick={() => { setSearchOpen(false); setSearchQuery(''); setSearchIndex([]); setSearchLoaded(false) }} style={{ textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '12px', padding: '10px 16px', borderBottom: '1px solid #f1f5f9', background: 'white' }}>
                  <span style={{ fontSize: '1.2rem', flexShrink: 0 }}>{getTypeIcon(item.type)}</span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{ margin: 0, fontSize: '0.85rem', fontWeight: 600, color: '#1e293b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.title}</p>
                    <p style={{ margin: '3px 0 0', fontSize: '0.7rem', color: '#94a3b8' }}>{getTypeLabel(item.type)}</p>
                  </div>
                </Link>
              ))}
            </div>
          )}

          {searchQuery.length >= 2 && searchLoaded && searchError && (
            <div role="status" style={{ maxWidth: '600px', margin: '0.5rem auto 0', padding: '1rem', textAlign: 'center', color: '#b45309', fontSize: '0.85rem' }}>Search abhi load nahi ho paya. Dobara try karein.</div>
          )}
          {searchQuery.length >= 2 && searchLoaded && !searchError && searchResults.length === 0 && (
            <div style={{ maxWidth: '600px', margin: '0.5rem auto 0', padding: '1rem', textAlign: 'center', color: '#94a3b8', fontSize: '0.85rem', background: 'white', borderRadius: '12px', border: '1px solid #e2e8f0' }}>Koi result nahi mila</div>
          )}
        </div>
      )}

      {menuOpen && (
        <div style={{ background: 'rgba(38,7,95,0.98)', backdropFilter: 'blur(10px)', padding: '0.75rem 1rem 1rem', display: 'flex', flexDirection: 'column', gap: '0.25rem', borderTop: '1px solid rgba(255,255,255,0.1)', position: 'fixed', top: '56px', left: 0, right: 0, zIndex: 9999, maxHeight: '80vh', overflowY: 'auto' }}>
          <Link href="/" onClick={() => setMenuOpen(false)} style={menuLink}>Home</Link>
          {user && dbUser?.role === 'student' ? (
            <>
              <Link href="/dashboard" onClick={() => setMenuOpen(false)} style={menuLink}>Student Dashboard</Link>
              <button type="button" onClick={handleStudentLogout} disabled={loggingOut} style={{ ...menuLink, textAlign: 'left', background: 'transparent', border: 0, cursor: 'pointer' }}>{loggingOut ? 'Signing out…' : 'Logout'}</button>
            </>
          ) : user ? (
            <Link href="/sb-control-7f3c9a2e/panel" onClick={() => setMenuOpen(false)} style={menuLink}>Admin Panel</Link>
          ) : (
            <Link href="/login" onClick={() => setMenuOpen(false)} style={menuLink}>Student Login</Link>
          )}
          <Link href="/contact" onClick={() => setMenuOpen(false)} style={menuLink}>Contact Us</Link>
        </div>
      )}
    </nav>
  )
}
