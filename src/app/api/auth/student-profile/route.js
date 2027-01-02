import { createRouteClient } from '@/lib/supabase/route'
import { isGoogleStudentIdentity } from '@/lib/auth/admin'

const PROFILE_FIELDS = 'name,mobile,dob,age,education,state,district,interested_jobs,role,is_blocked'
const EDUCATION_OPTIONS = new Set(['8th Class', '9th Class', '10th Class', '11th Class', '12th Class', 'Diploma', 'Undergraduate', 'Graduation', 'Postgraduate', 'Masters'])

function getAgeFromDob(value) {
  if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(value || '')) return null
  const [year, month, day] = value.split('-').map(Number)
  const birth = new Date(Date.UTC(year, month - 1, day))
  if (birth.getUTCFullYear() !== year || birth.getUTCMonth() !== month - 1 || birth.getUTCDate() !== day) return null
  const today = new Date()
  let age = today.getUTCFullYear() - year
  if (today.getUTCMonth() < month - 1 || (today.getUTCMonth() === month - 1 && today.getUTCDate() < day)) age -= 1
  return age
}

async function getStudentContext(request) {
  const context = createRouteClient(request)
  const { data: { user }, error } = await context.supabase.auth.getUser()
  if (error || !isGoogleStudentIdentity(user)) {
    return { ...context, user: null, response: context.json({ ok: false, error: 'AUTH_REQUIRED' }, { status: 401 }) }
  }

  const { data: profile, error: profileError } = await context.supabase
    .from('users')
    .select(PROFILE_FIELDS)
    .eq('id', user.id)
    .maybeSingle()

  if (profileError) {
    return { ...context, user: null, response: context.json({ ok: false, error: 'PROFILE_LOOKUP_FAILED' }, { status: 503 }) }
  }
  if (profile?.is_blocked === true || (profile?.role && profile.role !== 'student')) {
    return { ...context, user: null, response: context.json({ ok: false, error: 'ACCOUNT_NOT_ALLOWED' }, { status: 403 }) }
  }
  return { ...context, user, profile, response: null }
}

export async function GET(request) {
  const context = await getStudentContext(request)
  if (context.response) return context.response

  return context.json({
    ok: true,
    user: {
      id: context.user.id,
      email: context.user.email || '',
      name: context.user.user_metadata?.full_name || context.user.user_metadata?.name || '',
    },
    profile: context.profile || null,
  })
}

export async function POST(request) {
  const context = await getStudentContext(request)
  if (context.response) return context.response

  let body
  try {
    body = await request.json()
  } catch {
    return context.json({ ok: false, error: 'INVALID_REQUEST' }, { status: 400 })
  }

  const name = String(body?.name || '').trim()
  const mobile = String(body?.mobile || '').trim()
  const dob = String(body?.dob || '').trim()
  const education = String(body?.education || '').trim()
  const state = String(body?.state || '').trim()
  const district = String(body?.district || '').trim()
  const interestedJobs = String(body?.interested_jobs || '').trim()
  const age = getAgeFromDob(dob)

  if (!name || name.length > 100
    || !/^[6-9]\\d{9}$/.test(mobile)
    || age === null || age < 13 || age > 100
    || !EDUCATION_OPTIONS.has(education)
    || !state || state.length > 100
    || !district || district.length > 100
    || interestedJobs.length > 500) {
    return context.json({ ok: false, error: 'VALIDATION_FAILED' }, { status: 400 })
  }

  const payload = {
    id: context.user.id,
    name,
    email: String(context.user.email || '').trim().toLowerCase(),
    mobile,
    dob,
    age,
    education,
    state,
    district,
    interested_jobs: interestedJobs,
    role: 'student',
  }

  const query = context.profile
    ? context.supabase.from('users').update({
        name: payload.name,
        email: payload.email,
        mobile: payload.mobile,
        dob: payload.dob,
        age: payload.age,
        education: payload.education,
        state: payload.state,
        district: payload.district,
        interested_jobs: payload.interested_jobs,
        role: 'student',
      }).eq('id', context.user.id)
    : context.supabase.from('users').insert(payload)

  const { error: saveError } = await query
  if (saveError) return context.json({ ok: false, error: 'PROFILE_SAVE_FAILED' }, { status: 503 })
  return context.json({ ok: true })
}
