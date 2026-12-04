import { NavLink, Outlet } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../auth/AuthProvider'
import { bildLinksVergessen } from '../lib/dateien'

// Hauptnavigation – neue Module hier ergänzen
const MENUE = [
  { pfad: '/', label: 'Start' },
  { pfad: '/partner', label: 'Partner' },
  { pfad: '/leistungen', label: 'Leistungen' },
  { pfad: '/athleten', label: 'Kader' },
  { pfad: '/export', label: 'Export' },
]

export function Layout() {
  const { session } = useAuth()

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900 print:bg-white">
      <header className="bg-lila text-white print:hidden">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3">
          <NavLink to="/" className="font-marke text-xl font-bold uppercase tracking-wide">
            Rocket Rookies <span className="text-tuerkis">Hub</span>
          </NavLink>
          <div className="flex items-center gap-3 text-sm">
            <span className="hidden opacity-80 sm:inline">{session?.user.email}</span>
            <button
              onClick={() => {
                bildLinksVergessen()
                supabase.auth.signOut()
              }}
              className="rounded border border-white/40 px-3 py-1.5 hover:bg-white/10"
            >
              Abmelden
            </button>
          </div>
        </div>
        <nav className="mx-auto flex max-w-5xl gap-1 overflow-x-auto px-2">
          {MENUE.map((m) => (
            <NavLink
              key={m.pfad}
              to={m.pfad}
              end={m.pfad === '/'}
              className={({ isActive }) =>
                `border-b-4 px-3 py-2 text-sm font-semibold uppercase tracking-wide ${
                  isActive ? 'border-tuerkis' : 'border-transparent opacity-80 hover:opacity-100'
                }`
              }
            >
              {m.label}
            </NavLink>
          ))}
        </nav>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-6 print:max-w-none print:p-0">
        <Outlet />
      </main>
    </div>
  )
}
