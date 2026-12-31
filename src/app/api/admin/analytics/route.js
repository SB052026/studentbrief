import { NextResponse } from 'next/server'
import { createClient as createSupabaseClient } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/server'
import { isAdminUser } from '@/lib/auth/admin'
import { createBoundedFetch } from '@/lib/supabase/boundedFetch'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const PAGE_SIZE = 1000
const SERVICES = ['Jobs', 'Results', 'Admit Cards', 'Answer Keys', 'Mock Test', 'Subject Mock', 'PYQ', 'Live Test', 'Syllabus', 'Exam Pattern', 'Articles', 'Careers']
const ACTIONS = ['All', 'Click', 'View', 'Download']

function reply(body, status = 200) {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
}

async function authorize() {
  const supabase = await createClient()
  const { data: { user }, error } = await supabase.auth.getUser()
  return !error && isAdminUser(user)
}

function serviceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) return null
  return createSupabaseClient(url, key, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: createBoundedFetch() } })
}

function indiaMidnight(daysAgo = 0) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date())
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]))
  return new Date(Date.UTC(Number(values.year), Number(values.month) - 1, Number(values.day) - daysAgo) - 330 * 60000)
}

function getDateWindow(range) {
  const now = new Date()
  if (range === 'today') {
    const start = indiaMidnight(0)
    return { currentStart: start, previousStart: indiaMidnight(1), now, previousEnd: start }
  }
  if (range === '7d' || range === '30d') {
    const days = range === '7d' ? 7 : 30
    const currentStart = new Date(now.getTime() - days * 86400000)
    return { currentStart, previousStart: new Date(now.getTime() - days * 2 * 86400000), now, previousEnd: currentStart }
  }
  return { currentStart: null, previousStart: null, now, previousEnd: null }
}

async function fetchRows(client, table, columns, timeColumn, start, end) {
  const rows = []
  for (let offset = 0; ; offset += PAGE_SIZE) {
    let query = client.from(table).select(columns).order(timeColumn, { ascending: false }).range(offset, offset + PAGE_SIZE - 1)
    if (start) query = query.gte(timeColumn, start.toISOString())
    if (end) query = query.lt(timeColumn, end.toISOString())
    const { data, error } = await query
    if (error) throw new Error('Analytics source unavailable: ' + table)
    rows.push(...(data || []))
    if (!data || data.length < PAGE_SIZE) break
  }
  return rows
}

async function fetchNames(client, userIds, registrationIds) {
  const users = {}
  const registrations = {}
  const chunks = items => {
    const out = []
    for (let i = 0; i < items.length; i += 200) out.push(items.slice(i, i + 200))
    return out
  }
  for (const group of chunks([...new Set(userIds.filter(Boolean))])) {
    if (!group.length) continue
    const { data, error } = await client.from('users').select('id,name').in('id', group)
    if (error) throw new Error('Student labels unavailable')
    for (const row of data || []) users[row.id] = row.name || 'Student'
  }
  for (const group of chunks([...new Set(registrationIds.filter(Boolean))])) {
    if (!group.length) continue
    const { data, error } = await client.from('live_test_registrations').select('id,name').in('id', group)
    if (error) throw new Error('Registration labels unavailable')
    for (const row of data || []) registrations[row.id] = row.name || 'Live Test student'
  }
  return { users, registrations }
}

function normalizeLocation(value) {
  const location = typeof value === 'string' ? value.trim() : ''
  if (!location || /^(denied|not supported|unknown|location not shared|permission denied)$/i.test(location)) return 'Location Not Shared'
  return location
}

function normalizeDevice(value) {
  const device = typeof value === 'string' ? value.trim() : ''
  if (!device) return 'Unknown'
  if (/android/i.test(device)) return 'Android'
  if (/iphone|ipad|ios/i.test(device)) return 'iOS'
  if (/windows/i.test(device)) return 'Windows'
  if (/mac|macos|os x/i.test(device)) return 'macOS'
  if (/linux/i.test(device)) return 'Linux'
  if (/chrome ?os/i.test(device)) return 'ChromeOS'
  if (/unknown/i.test(device)) return 'Unknown'
  return device.slice(0, 40)
}

function legacyPdfService(row) {
  const value = String(row.pdf_type || row.category || '').toLowerCase()
  if (value.includes('pyp') || value.includes('pyq') || value.includes('previous')) return 'PYQ'
  if (value.includes('exam_pattern') || value.includes('pattern')) return 'Exam Pattern'
  if (value.includes('syllabus')) return 'Syllabus'
  if (value.includes('subject')) return 'Subject Mock'
  if (value.includes('mock')) return 'Mock Test'
  if (value.includes('admit')) return 'Admit Cards'
  if (value.includes('answer')) return 'Answer Keys'
  return row.category || 'Downloads'
}

function toActivityRows(sources, names) {
  const events = []
  for (const row of sources.analyticsEvents) {
    const rawAction = row.action
    const filterAction = rawAction === 'test_start' || rawAction === 'test_complete' ? 'Click' : rawAction[0].toUpperCase() + rawAction.slice(1)
    events.push({
      id: 'event-' + row.id, created_at: row.created_at, service: row.service,
      item_title: row.item_title || row.service,
      student_name: names.users[row.user_id] || names.registrations[row.registration_id] || 'Guest',
      user_id: row.user_id || null, registration_id: row.registration_id || null,
      device: normalizeDevice(row.device),
      action: rawAction === 'test_start' ? 'Start' : rawAction === 'test_complete' ? 'Complete' : filterAction,
      filter_action: filterAction, location_name: normalizeLocation(row.location_name), page: row.page || '',
    })
  }
  for (const row of sources.userActivity) {
    const service = row.test_type === 'mock' ? 'Mock Test' : row.test_type === 'pyp' ? 'PYQ' : 'Practice'
    events.push({
      id: 'activity-' + row.id, created_at: row.created_at, service,
      item_title: row.test_title || service, student_name: names.users[row.user_id] || 'Guest',
      user_id: row.user_id || null, registration_id: null, device: normalizeDevice(row.device),
      action: 'Start', filter_action: 'Click', location_name: normalizeLocation(row.location_name), page: '',
    })
  }
  for (const row of sources.pdfDownloads) {
    const service = legacyPdfService(row)
    events.push({
      id: 'download-' + row.id, created_at: row.created_at, service,
      item_title: row.pdf_title || row.category || service, student_name: names.users[row.user_id] || 'Guest',
      user_id: row.user_id || null, registration_id: null, device: normalizeDevice(row.device),
      action: 'Download', filter_action: 'Download', location_name: normalizeLocation(row.location_name), page: '',
    })
  }
  return events.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
}

function matchesFilters(row, filters) {
  if (filters.location !== 'All Locations' && row.location_name !== filters.location) return false
  if (filters.service !== 'All Services' && row.service !== filters.service) return false
  if (filters.device !== 'All Devices' && row.device !== filters.device) return false
  if (filters.action !== 'All' && row.filter_action !== filters.action) return false
  return true
}

function averageRating(rows) {
  return rows.length ? rows.reduce((sum, row) => sum + Number(row.rating || 0), 0) / rows.length : null
}

function percentChange(current, previous) {
  if (!previous) return current ? 'New' : '0%'
  const change = ((current - previous) / previous) * 100
  return (change > 0 ? '+' : '') + change.toFixed(1) + '%'
}

function hourInIndia(value) {
  return Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', hourCycle: 'h23' }).format(new Date(value)))
}

function peopleCount(rows) {
  return new Set(rows.flatMap(row => [
    row.user_id ? 'user:' + row.user_id : null,
    row.registration_id ? 'registration:' + row.registration_id : null,
  ]).filter(Boolean)).size
}

function summarize(events, feedback, attempts) {
  const clicks = events.filter(row => row.filter_action === 'Click').length
  const viewsDownloads = events.filter(row => row.filter_action === 'View' || row.filter_action === 'Download').length
  const locations = new Set(events.map(row => row.location_name).filter(value => value !== 'Location Not Shared'))
  const students = new Set()
  events.forEach(row => {
    if (row.user_id) students.add('user:' + row.user_id)
    if (row.registration_id) students.add('registration:' + row.registration_id)
  })
  attempts.forEach(row => { if (row.user_id) students.add('user:' + row.user_id) })
  feedback.forEach(row => { if (row.user_id) students.add('user:' + row.user_id) })
  return { totalClicks: clicks, uniqueStudents: students.size, activeLocations: locations.size, viewsDownloads, averageRating: averageRating(feedback) }
}

function groupBy(rows, keyFn) {
  const map = new Map()
  for (const row of rows) {
    const key = keyFn(row)
    const current = map.get(key) || []
    current.push(row)
    map.set(key, current)
  }
  return map
}

function buildDashboard(events, feedback, attempts, userActivity, filters) {
  const filteredEvents = events.filter(row => matchesFilters(row, filters))
  const filteredFeedback = filters.action === 'All' ? feedback.filter(row => {
    const location = normalizeLocation(row.location_name)
    const service = row.liked_service || 'Not specified'
    const device = normalizeDevice(row.device)
    return (filters.location === 'All Locations' || location === filters.location)
      && (filters.service === 'All Services' || service === filters.service)
      && (filters.device === 'All Devices' || device === filters.device)
  }) : []

  const locationGroups = groupBy(filteredEvents, row => row.location_name)
  const locations = [...locationGroups.entries()].map(([location, rows]) => ({
    location, students: peopleCount(rows), clicks: rows.filter(row => row.filter_action === 'Click').length,
    services: [...new Set(rows.map(row => row.service))].sort(),
  })).sort((a, b) => b.clicks - a.clicks)

  const deviceGroups = groupBy(filteredEvents, row => row.device)
  const devices = [...deviceGroups.entries()].map(([device, rows]) => ({
    device, students: peopleCount(rows), clicks: rows.filter(row => row.filter_action === 'Click').length,
  })).sort((a, b) => b.clicks - a.clicks)

  const hours = Array.from({ length: 24 }, (_, hour) => ({ hour, count: 0 }))
  filteredEvents.forEach(row => { hours[hourInIndia(row.created_at)].count += 1 })

  const viewDownloadGroups = groupBy(
    filteredEvents.filter(row => row.filter_action === 'View' || row.filter_action === 'Download'),
    row => [row.service, row.item_title, row.filter_action, row.location_name === 'Location Not Shared' ? 'Device: ' + row.device : row.location_name].join('|')
  )
  const viewDownloads = [...viewDownloadGroups.values()].map(rows => ({
    service: rows[0].service, item: rows[0].item_title, action: rows[0].filter_action, count: rows.length,
    locationOrDevice: rows[0].location_name === 'Location Not Shared' ? 'Device: ' + rows[0].device : rows[0].location_name,
  })).sort((a, b) => b.count - a.count)

  const contentGroups = groupBy(filteredEvents, row => [row.service, row.item_title].join('|'))
  const content = [...contentGroups.values()].map(rows => ({ service: rows[0].service, item: rows[0].item_title, count: rows.length }))
    .sort((a, b) => b.count - a.count)

  const userActivityByAttempt = new Map()
  userActivity.forEach(row => {
    if (row.user_id && row.test_id) userActivityByAttempt.set(row.user_id + ':' + row.test_id, row)
  })
  const canShowMock = filters.service === 'All Services' || filters.service === 'Mock Test'
  const canShowPyp = filters.service === 'All Services' || filters.service === 'PYQ'
  const canShowLive = filters.service === 'All Services' || filters.service === 'Live Test'
  const canShowTests = filters.action === 'All' || filters.action === 'Click'
  const mockAttemptRows = canShowMock && canShowTests ? attempts.filter(attempt => {
    const source = userActivityByAttempt.get(attempt.user_id + ':' + attempt.test_id)
    return (filters.location === 'All Locations' || normalizeLocation(source?.location_name) === filters.location)
      && (filters.device === 'All Devices' || normalizeDevice(source?.device) === filters.device)
  }) : []
  const mockActivityStarts = canShowMock && canShowTests ? userActivity.filter(row => {
    if (row.test_type !== 'mock') return false
    return (filters.location === 'All Locations' || normalizeLocation(row.location_name) === filters.location)
      && (filters.device === 'All Devices' || normalizeDevice(row.device) === filters.device)
      && !(row.user_id && row.test_id && attempts.some(attempt => attempt.user_id === row.user_id && attempt.test_id === row.test_id))
  }).map(row => ({
    id: 'legacy-' + row.id, user_id: row.user_id || null, test_id: row.test_id,
    status: null, started_at: row.created_at, created_at: row.created_at,
  })) : []
  const mockRows = [...mockAttemptRows, ...mockActivityStarts]
  const pypRows = canShowPyp && canShowTests ? events.filter(row => row.id.startsWith('event-') && row.service === 'PYQ' && (row.action === 'Start' || row.action === 'Complete') && matchesFilters(row, filters)) : []
  const pypActivityStarts = canShowPyp && canShowTests ? userActivity.filter(row => {
    if (row.test_type !== 'pyp') return false
    return (filters.location === 'All Locations' || normalizeLocation(row.location_name) === filters.location)
      && (filters.device === 'All Devices' || normalizeDevice(row.device) === filters.device)
  }) : []
  const liveRows = canShowLive && canShowTests ? events.filter(row => row.service === 'Live Test' && (row.action === 'Start' || row.action === 'Complete') && matchesFilters(row, filters)) : []
  const funnel = [
    { service: 'Mock Test', started: mockRows.length, completed: mockRows.filter(row => row.status === 'submitted').length },
    { service: 'PYQ', started: pypActivityStarts.length + pypRows.filter(row => row.action === 'Start').length, completed: pypRows.filter(row => row.action === 'Complete').length },
    { service: 'Live Test', started: liveRows.filter(row => row.action === 'Start').length, completed: liveRows.filter(row => row.action === 'Complete').length },
  ].map(row => ({ ...row, completionRate: row.started ? Math.round(row.completed / row.started * 100) : 0 }))

  const likedGroups = groupBy(filteredFeedback, row => row.liked_service || 'Not specified')
  const likedServices = [...likedGroups.entries()].map(([service, rows]) => ({ service, count: rows.length })).sort((a, b) => b.count - a.count)

  return {
    kpis: summarize(filteredEvents, filteredFeedback, mockRows),
    activity: filteredEvents.map(({ user_id, registration_id, ...row }) => row),
    locations, devices, peakHours: hours, viewDownloads,
    topContent: content.slice(0, 5), lowContent: content.slice(-5).reverse(), funnel,
    feedback: filteredFeedback.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .map(({ user_id, ...row }) => row),
    feedbackSummary: { total: filteredFeedback.length, averageRating: averageRating(filteredFeedback), likedServices },
    csvEvents: filteredEvents, csvFeedback: filteredFeedback,
  }
}

function csvCell(value) {
  const raw = String(value ?? '').replace(/\r?\n/g, ' ')
  const safe = /^[\s]*[=+\-@]/.test(raw) ? "'" + raw : raw
  return '"' + safe.replace(/"/g, '""') + '"'
}

function makeCsv(dashboard) {
  const header = ['Date (IST)', 'Service', 'Item', 'Student', 'Device / OS', 'Action', 'Location', 'Rating', 'Liked Service', 'Feedback', 'Page']
  const events = dashboard.csvEvents.map(row => [
    new Date(row.created_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }),
    row.service, row.item_title, row.student_name, row.device, row.action, row.location_name, '', '', '', row.page,
  ])
  const feedback = dashboard.csvFeedback.map(row => [
    new Date(row.created_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }),
    row.liked_service || 'Feedback', 'Site Feedback', row.student_name || 'Guest', normalizeDevice(row.device),
    'Rating', normalizeLocation(row.location_name), row.rating, row.liked_service || '', row.comment || '', row.page || '',
  ])
  return [header, ...events, ...feedback].map(row => row.map(csvCell).join(',')).join('\r\n')
}

async function getDashboard(client, searchParams) {
  const range = ['today', '7d', '30d', 'all'].includes(searchParams.get('range')) ? searchParams.get('range') : 'all'
  const filters = {
    location: searchParams.get('location') || 'All Locations',
    service: searchParams.get('service') || 'All Services',
    device: searchParams.get('device') || 'All Devices',
    action: ACTIONS.includes(searchParams.get('action')) ? searchParams.get('action') : 'All',
  }
  const dateWindow = getDateWindow(range)
  const queryStart = dateWindow.previousStart || null
  const queryEnd = dateWindow.now
  const [analyticsEvents, userActivity, pdfDownloads, feedbackRows, attempts] = await Promise.all([
    fetchRows(client, 'analytics_events', 'id,user_id,registration_id,service,item_title,action,page,device,location_name,created_at', 'created_at', queryStart, queryEnd),
    fetchRows(client, 'user_activity', 'id,user_id,test_id,test_type,test_title,location_name,device,created_at', 'created_at', queryStart, queryEnd),
    fetchRows(client, 'pdf_downloads', 'id,user_id,pdf_title,pdf_type,location_name,device,category,created_at', 'created_at', queryStart, queryEnd),
    fetchRows(client, 'feedback', 'id,rating,comment,page,location_name,device,liked_service,user_id,created_at', 'created_at', queryStart, queryEnd),
    fetchRows(client, 'mock_test_attempts', 'id,user_id,test_id,test_title,status,started_at,submitted_at,created_at', 'created_at', queryStart, queryEnd),
  ])

  const userIds = [
    ...analyticsEvents.map(row => row.user_id), ...userActivity.map(row => row.user_id),
    ...feedbackRows.map(row => row.user_id), ...attempts.map(row => row.user_id),
  ]
  const names = await fetchNames(client, userIds, analyticsEvents.map(row => row.registration_id))
  const allEvents = toActivityRows({ analyticsEvents, userActivity, pdfDownloads }, names)
  const allFeedback = feedbackRows.map(row => ({ ...row, student_name: names.users[row.user_id] || 'Guest' }))
  const isCurrent = date => !dateWindow.currentStart || new Date(date).getTime() >= dateWindow.currentStart.getTime()
  const isPrevious = date => Boolean(dateWindow.previousStart && dateWindow.previousEnd
    && new Date(date).getTime() >= dateWindow.previousStart.getTime()
    && new Date(date).getTime() < dateWindow.previousEnd.getTime())

  const currentEvents = allEvents.filter(row => isCurrent(row.created_at))
  const previousEvents = allEvents.filter(row => isPrevious(row.created_at))
  const currentFeedback = allFeedback.filter(row => isCurrent(row.created_at))
  const previousFeedback = allFeedback.filter(row => isPrevious(row.created_at))
  const currentAttempts = attempts.filter(row => isCurrent(row.started_at || row.created_at))
  const previousAttempts = attempts.filter(row => isPrevious(row.started_at || row.created_at))
  const currentUserActivity = userActivity.filter(row => isCurrent(row.created_at))
  const previousUserActivity = userActivity.filter(row => isPrevious(row.created_at))

  const currentDashboard = buildDashboard(currentEvents, currentFeedback, currentAttempts, currentUserActivity, filters)
  const previousDashboard = buildDashboard(previousEvents, previousFeedback, previousAttempts, previousUserActivity, filters)
  const currentKpis = currentDashboard.kpis
  const previousKpis = previousDashboard.kpis
  const trends = dateWindow.previousStart ? {
    totalClicks: percentChange(currentKpis.totalClicks, previousKpis.totalClicks),
    uniqueStudents: percentChange(currentKpis.uniqueStudents, previousKpis.uniqueStudents),
    activeLocations: percentChange(currentKpis.activeLocations, previousKpis.activeLocations),
    viewsDownloads: percentChange(currentKpis.viewsDownloads, previousKpis.viewsDownloads),
    averageRating: percentChange(currentKpis.averageRating || 0, previousKpis.averageRating || 0),
  } : { totalClicks: '—', uniqueStudents: '—', activeLocations: '—', viewsDownloads: '—', averageRating: '—' }

  const locationOptions = [...new Set(currentEvents.map(row => row.location_name).concat(currentFeedback.map(row => normalizeLocation(row.location_name))))].sort()
  const deviceOptions = [...new Set(['Android', 'iOS', 'Windows', 'macOS', 'Linux', 'ChromeOS', 'Unknown'].concat(currentEvents.map(row => row.device), currentFeedback.map(row => normalizeDevice(row.device))))].sort()
  const serviceOptions = [...new Set(SERVICES.concat(currentEvents.map(row => row.service), currentFeedback.map(row => row.liked_service).filter(Boolean)))].sort()

  const { csvEvents, csvFeedback, ...safeDashboard } = currentDashboard
  return {
    range, filters,
    filtersOptions: {
      locations: ['All Locations', 'Location Not Shared', ...locationOptions.filter(value => value !== 'Location Not Shared')],
      services: ['All Services', ...serviceOptions.filter(value => value !== 'All Services')],
      devices: ['All Devices', ...deviceOptions.filter(value => value !== 'All Devices')],
      actions: ACTIONS,
    },
    kpis: currentKpis, trends, ...safeDashboard,
    periodLabel: range === 'today' ? 'Today vs previous day' : range === '7d' ? 'vs previous 7 days' : range === '30d' ? 'vs previous 30 days' : 'All-time view',
    csvEvents, csvFeedback,
  }
}

export async function GET(request) {
  if (!(await authorize())) return reply({ ok: false, error: 'Admin access required.' }, 403)
  const client = serviceClient()
  if (!client) return reply({ ok: false, error: 'Analytics service unavailable.' }, 503)
  try {
    const dashboard = await getDashboard(client, request.nextUrl.searchParams)
    if (request.nextUrl.searchParams.get('format') === 'csv') {
      const csv = makeCsv(dashboard)
      return new NextResponse(csv, {
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': 'attachment; filename="studentbrief-analytics-' + new Date().toISOString().slice(0, 10) + '.csv"',
          'Cache-Control': 'no-store',
          'X-Content-Type-Options': 'nosniff',
        },
      })
    }
    const { csvEvents, csvFeedback, ...safeDashboard } = dashboard
    return reply({ ok: true, dashboard: safeDashboard })
  } catch {
    return reply({ ok: false, error: 'Analytics data could not be loaded. Check admin database permissions and retry.' }, 500)
  }
}
