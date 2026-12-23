import { createClient } from '@/lib/supabase/server'

export default async function sitemap() {
  const supabase = await createClient()
  const baseUrl = 'https://www.studentbrief.in'
  const now = new Date()

  const staticPages = [
    { url: baseUrl, lastModified: now, changeFrequency: 'daily', priority: 1 },
    { url: `${baseUrl}/jobs`, lastModified: now, changeFrequency: 'daily', priority: 0.9 },
    { url: `${baseUrl}/results`, lastModified: now, changeFrequency: 'daily', priority: 0.9 },
    { url: `${baseUrl}/answerkey`, lastModified: now, changeFrequency: 'daily', priority: 0.8 },
    { url: `${baseUrl}/admitcard`, lastModified: now, changeFrequency: 'daily', priority: 0.8 },
    { url: `${baseUrl}/syllabus`, lastModified: now, changeFrequency: 'weekly', priority: 0.7 },
    { url: `${baseUrl}/dashboard/mock-test`, lastModified: now, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${baseUrl}/dashboard/pyp`, lastModified: now, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${baseUrl}/dashboard/subject-mock`, lastModified: now, changeFrequency: 'weekly', priority: 0.7 },
    { url: `${baseUrl}/contact`, lastModified: now, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${baseUrl}/about`, lastModified: now, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${baseUrl}/privacy`, lastModified: now, changeFrequency: 'monthly', priority: 0.3 },
    { url: `${baseUrl}/terms`, lastModified: now, changeFrequency: 'monthly', priority: 0.3 },
  ]

  // These tables use created_at, not updated_at. Avoid querying nonexistent columns.
  const [jobsResult, resultsResult, answerKeysResult, admitCardsResult] = await Promise.all([
    supabase.from('jobs').select('id, created_at, job_categories(slug)').order('created_at', { ascending: false }),
    supabase.from('results').select('id, created_at, result_categories(slug)').order('created_at', { ascending: false }),
    supabase.from('answerkeys').select('id, created_at, answerkey_categories(slug)').order('created_at', { ascending: false }),
    supabase.from('admitcards').select('id, created_at, admitcard_categories(slug)').order('created_at', { ascending: false }),
  ])

  const jobPages = (jobsResult.data || []).filter(job => job.job_categories?.slug).map(job => ({
    url: `${baseUrl}/jobs/${job.job_categories.slug}/${job.id}`,
    lastModified: job.created_at ? new Date(job.created_at) : now,
    changeFrequency: 'weekly',
    priority: 0.8,
  }))

  const resultPages = (resultsResult.data || []).filter(item => item.result_categories?.slug).map(item => ({
    url: `${baseUrl}/results/${item.result_categories.slug}/${item.id}`,
    lastModified: item.created_at ? new Date(item.created_at) : now,
    changeFrequency: 'weekly',
    priority: 0.7,
  }))

  const answerKeyPages = (answerKeysResult.data || []).filter(item => item.answerkey_categories?.slug).map(item => ({
    url: `${baseUrl}/answerkey/${item.answerkey_categories.slug}/${item.id}`,
    lastModified: item.created_at ? new Date(item.created_at) : now,
    changeFrequency: 'weekly',
    priority: 0.6,
  }))

  const admitCardPages = (admitCardsResult.data || []).filter(item => item.admitcard_categories?.slug).map(item => ({
    url: `${baseUrl}/admitcard/${item.admitcard_categories.slug}/${item.id}`,
    lastModified: item.created_at ? new Date(item.created_at) : now,
    changeFrequency: 'weekly',
    priority: 0.6,
  }))

  return [...staticPages, ...jobPages, ...resultPages, ...answerKeyPages, ...admitCardPages]
}
