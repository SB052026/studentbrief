import { NextResponse } from 'next/server'
import { createClient as createSupabaseClient } from '@supabase/supabase-js'
export const dynamic = 'force-dynamic'
const reply = (data, status = 200) => NextResponse.json(data, { status, headers: { 'Cache-Control': 'no-store' } })
export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) return reply({ ok: false, error: 'Career listings unavailable.' }, 503)
  const db = createSupabaseClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
  const today = new Date().toISOString().slice(0,10)
  const [{ data: careers, error }, { data: settings }] = await Promise.all([
    db.from('careers').select('id,title,company_name,department,location,job_type,experience,salary,description,requirements,work_items,eligibility,education,last_date').eq('is_active', true).or(`last_date.is.null,last_date.gte.${today}`).order('order_no').order('created_at', { ascending: false }),
    db.from('career_settings').select('company_info,company_info_visible').eq('id', true).maybeSingle(),
  ])
  if (error) return reply({ ok: false, error: 'Career listings could not be loaded.' }, 500)
  return reply({ ok: true, careers: careers || [], companyInfo: settings?.company_info_visible ? settings.company_info : '' })
}