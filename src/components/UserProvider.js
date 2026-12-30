'use client'

import { createContext, useContext, useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { usePathname } from 'next/navigation'

const UserContext = createContext({ user: null, dbUser: null, loading: true })

export function UserProvider({ children }) {
  const pathname = usePathname()
  const isStudentArea = pathname === '/dashboard' || pathname.startsWith('/dashboard/')
  const [user, setUser] = useState(null)
  const [dbUser, setDbUser] = useState(null)
  const [loading, setLoading] = useState(true)

  async function fetchDbUser(supabase, authUser) {
    if (!authUser) return null
    const { data, error } = await supabase
      .from('users')
      .select('id,name,email,mobile,role,avatar_url,age,education,state,district,city,village,pincode,interested_jobs,subscription_status,trial_start')
      .eq('id', authUser.id)
      .maybeSingle()
    if (error) {
      console.error('Student profile lookup failed:', error.message)
      return null
    }
    return data || null
  }

  async function signOut() {
    const supabase = createClient()
    const { error } = await supabase.auth.signOut({ scope: 'local' })
    if (error) throw error
    setUser(null)
    setDbUser(null)
    setLoading(false)
  }

  useEffect(() => {
    if (!isStudentArea) {
      setUser(null)
      setDbUser(null)
      setLoading(false)
      return
    }

    const supabase = createClient()
    let mounted = true

    async function init() {
      try {
        const { data: { user: authUser }, error } = await supabase.auth.getUser()
        if (error) throw error
        if (!mounted) return
        setUser(authUser || null)
        const profile = await fetchDbUser(supabase, authUser)
        if (mounted) setDbUser(profile)
      } catch (error) {
        console.error('Authentication initialization failed:', error)
        if (mounted) {
          setUser(null)
          setDbUser(null)
        }
      } finally {
        if (mounted) setLoading(false)
      }
    }

    init()

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return
      const authUser = session?.user || null
      setUser(authUser)
      if (!authUser) {
        setDbUser(null)
        setLoading(false)
        return
      }
      setLoading(true)
      Promise.resolve().then(async () => {
        const profile = await fetchDbUser(supabase, authUser)
        if (mounted) setDbUser(profile)
      }).finally(() => {
        if (mounted) setLoading(false)
      })
    })

    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [isStudentArea])

  useEffect(() => {
    if (!isStudentArea || !user?.id || dbUser?.role !== 'student') return
    let cancelled = false

    async function syncGuestAttempts() {
      let pending
      try {
        pending = JSON.parse(localStorage.getItem('sb_guest_mock_attempts') || '[]')
        if (!Array.isArray(pending) || pending.length === 0) return
      } catch {
        return
      }

      const supabase = createClient()
      const remaining = []
      for (const item of pending) {
        if (cancelled) return
        let attemptId = item.attemptId || null
        if (!attemptId) {
          const { data: created, error: createError } = await supabase
            .from('mock_test_attempts')
            .insert({ test_id: item.test_id })
            .select('id')
            .single()
          if (createError || !created?.id) {
            remaining.push(item)
            continue
          }
          attemptId = created.id
          item.attemptId = attemptId
          try { localStorage.setItem('sb_guest_mock_attempts', JSON.stringify([...remaining, ...pending.slice(pending.indexOf(item))])) } catch {}
        }

        const { data: saved, error: saveError } = await supabase
          .from('mock_test_attempts')
          .update({ answers: item.answers, duration_seconds: item.duration_seconds, status: 'submitted' })
          .eq('id', attemptId)
          .eq('status', 'in_progress')
          .select('id')
          .maybeSingle()

        if (!saveError && saved?.id) continue
        const { data: existing } = await supabase
          .from('mock_test_attempts').select('id,status').eq('id', attemptId).maybeSingle()
        if (existing?.status !== 'submitted') remaining.push(item)
      }

      if (!cancelled) {
        try { localStorage.setItem('sb_guest_mock_attempts', JSON.stringify(remaining)) } catch {}
      }
    }

    syncGuestAttempts()
    return () => { cancelled = true }
  }, [isStudentArea, user?.id, dbUser?.role])

  return (
    <UserContext.Provider value={{ user, dbUser, loading, signOut }}>
      {children}
    </UserContext.Provider>
  )
}

export function useUser() {
  return useContext(UserContext)
}
