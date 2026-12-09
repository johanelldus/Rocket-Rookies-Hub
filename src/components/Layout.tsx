import { NavLink, Outlet } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../auth/AuthProvider'
import { bildLinksVergessen } from '../lib/dateien'
import wortmarkeWeiss from '../assets/marke/wortmarke-weiss.png'

// Hauptnavigation – neue Module hier ergänzen
const MENUE = [
  { pfad: '/', label: 'Start' },
  { pfad: '/partner', label: 'Partner' },
  { pfad: '/leistungen', label: 'Leistungen' },
  { pfad: '/athleten', label: 'Kader' },
  { pfad: '/wettkaempfe', label: 'Wettkämpfe' },
  { pfad: '/presse', label: 'Presse' },
  { pfad: '/kanaele', label: 'Social & Web' },
  { pfad: '/export', label: 'Export' },
]

export function Layout() {
  const { session } = useAuth()

  return (
    <div className="min-h-screen bg-gray-100 print:bg-white">
      <header className="bg-schwarz text-white print:hidden">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 pt-4 pb-2">
          {/* Logo laut Leitfaden: weiße Fassung auf dunkler Fläche, ohne Effekte */}
          <NavLink to="/" className="flex items-center gap-3" aria-label="Startseite">
            <img src={wortmarkeWeiss} alt="Rocket Rookies" className="h-6 w-auto sm:h-8" />
            <span className="kicker hidden sm:inline">Hub</span>
          </NavLink>
          <div className="flex items-center gap-3 text-sm">
            <span className="hidden font-light opacity-70 md:inline">{session?.user.email}</span>
            <button
              onClick={() => {
                bildLinksVergessen()
                supabase.auth.signOut()
              }}
              className="rounded border border-white/40 px-3 py-1 font-bold uppercase tracking-wide hover:bg-white/10"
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
                `whitespace-nowrap border-b-4 px-3 py-2 text-sm font-bold uppercase tracking-wider ${
                  isActive ? 'border-tuerkis text-white' : 'border-transparent text-white/60 hover:text-white'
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
