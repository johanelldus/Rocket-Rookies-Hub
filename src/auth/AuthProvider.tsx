import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'

type AuthState = {
  session: Session | null
  laedt: boolean
}

const AuthContext = createContext<AuthState>({ session: null, laedt: true })

/** Stellt die aktuelle Supabase-Session für die ganze App bereit. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [laedt, setLaedt] = useState(true)

  useEffect(() => {
    // 1. Beim Start vorhandene Session laden (bleibt im Browser gespeichert)
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setLaedt(false)
    })
    // 2. Auf Login/Logout reagieren
    const { data } = supabase.auth.onAuthStateChange((_event, neueSession) => {
      setSession(neueSession)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  return <AuthContext.Provider value={{ session, laedt }}>{children}</AuthContext.Provider>
}

export function useAuth() {
  return useContext(AuthContext)
}
