import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

function response(body, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store' },
  })
}

export async function GET(request) {
  const params = new URL(request.url).searchParams
  const paperId = params.get('paperId') || ''
  const subject = params.get('subject')
  const countOnly = params.get('countOnly') === 'true'

  if (!UUID_RE.test(paperId)) return response({ ok: false, error: 'Invalid paper reference.' }, 400)
  if (subject !== null && (!subject.trim() || subject.length > 120)) {
    return response({ ok: false, error: 'Invalid subject.' }, 400)
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!supabaseUrl || !serviceRoleKey) {
    console.error('PYQ question service credentials are not configured.')
    return response({ ok: false, error: 'Question service is temporarily unavailable.' }, 503)
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })

  const { data: paper, error: paperError } = await admin
    .from('pyp')
    .select('id')
    .eq('id', paperId)
    .maybeSingle()

  if (paperError || !paper) return response({ ok: false, error: 'Paper not found.' }, 404)

  if (countOnly) {
    let query = admin.from('pyp_questions').select('id', { count: 'exact', head: true }).eq('pyp_id', paperId)
    if (subject !== null) query = query.eq('category', subject)
    const { count, error } = await query
    if (error) {
      console.error('PYQ question count failed:', error.message)
      return response({ ok: false, error: 'Question count is unavailable.' }, 503)
    }
    return response({ ok: true, count: count || 0 })
  }

  let query = admin
    .from('pyp_questions')
    .select('id,pyp_id,question,option_a,option_b,option_c,option_d,category,created_at,question_image,option_a_image,option_b_image,option_c_image,option_d_image')
    .eq('pyp_id', paperId)
    .order('created_at', { ascending: true })
    .limit(500)

  if (subject !== null) query = query.eq('category', subject)
  const { data, error } = await query
  if (error) {
    console.error('PYQ question lookup failed:', error.message)
    return response({ ok: false, error: 'Questions could not be loaded.' }, 503)
  }

  return response({ ok: true, questions: data || [] })
}
