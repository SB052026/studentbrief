const PAGE_SIZE = 500

/**
 * Read every Latest Updates record without relying on PostgREST's default row cap.
 * The jobs table is the canonical store for all four update types.
 */
export async function fetchLatestUpdates(supabase, { select = '*', updateType = null } = {}) {
  const rows = []
  let start = 0

  while (true) {
    let query = supabase
      .from('jobs')
      .select(select)
      .order('created_at', { ascending: false })
      .order('id', { ascending: true })
      .range(start, start + PAGE_SIZE - 1)

    if (updateType) query = query.eq('update_type', updateType)

    const { data, error } = await query
    if (error) throw error

    const page = data || []
    rows.push(...page)
    if (page.length < PAGE_SIZE) break
    start += PAGE_SIZE
  }

  return rows
}
