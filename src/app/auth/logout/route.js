import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET(request) {
  const destination = new URL('/sb-control-7f3c9a2e?logged_out=1', request.url)
  const response = NextResponse.redirect(destination)

  try {
    const supabase = await createClient()
    await Promise.race([
      supabase.auth.signOut({ scope: 'local' }),
      new Promise(resolve => setTimeout(resolve, 2500)),
    ])
  } catch (error) {
    console.error('Admin logout cleanup:', error?.message || error)
  }

  for (const cookie of request.cookies.getAll()) {
    if (cookie.name.startsWith('sb-')) {
      response.cookies.set(cookie.name, '', {
        path: '/',
        maxAge: 0,
        expires: new Date(0),
        sameSite: 'lax',
      })
    }
  }

  return response
}
