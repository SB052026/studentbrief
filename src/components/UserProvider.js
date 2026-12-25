'use client'

import { createContext, useContext, useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

const UserContext = createContext({ user: null, dbUser: null, loading: true })

export function UserProvider({ children }) {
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
  }, [])

  return (
    <UserContext.Provider value={{ user, dbUser, loading, signOut }}>
      {children}
    </UserContext.Provider>
  )
}

export function useUser() {
  return useContext(UserContext)
}
