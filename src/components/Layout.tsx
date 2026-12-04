import { NavLink, Outlet } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../auth/AuthProvider'

export function Layout() {
  const { session } = useAuth()

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900">
      <header className="bg-lila text-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3">
          <NavLink to="/" className="font-marke text-xl font-bold uppercase tracking-wide">
            Rocket Rookies <span className="text-tuerkis">Hub</span>
          </NavLink>
          <div className="flex items-center gap-3 text-sm">
            <span className="hidden sm:inline opacity-80">{session?.user.email}</span>
            <button
              onClick={() => supabase.auth.signOut()}
              className="rounded border border-white/40 px-3 py-1.5 hover:bg-white/10"
            >
              Abmelden
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-6">
        <Outlet />
      </main>
    </div>
  )
}
