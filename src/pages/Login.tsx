import { useState, type FormEvent } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../auth/AuthProvider'

export function Login() {
  const { session } = useAuth()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [passwort, setPasswort] = useState('')
  const [fehler, setFehler] = useState<string | null>(null)
  const [sendet, setSendet] = useState(false)

  // Bereits eingeloggt? Dann zurück zur ursprünglich gewünschten Seite.
  const ziel = (location.state as { von?: string } | null)?.von ?? '/'
  if (session) return <Navigate to={ziel} replace />

  async function anmelden(e: FormEvent) {
    e.preventDefault()
    setSendet(true)
    setFehler(null)
    const { error } = await supabase.auth.signInWithPassword({ email, password: passwort })
    if (error) setFehler('Anmeldung fehlgeschlagen. E-Mail oder Passwort prüfen.')
    setSendet(false)
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-lila px-4">
      <form onSubmit={anmelden} className="w-full max-w-sm space-y-4 rounded-lg bg-white p-6 shadow-lg">
        <h1 className="text-2xl text-lila">
          Rocket Rookies <span className="text-tuerkis">Hub</span>
        </h1>
        <label className="block">
          <span className="text-sm font-medium">E-Mail</span>
          <input
            type="email"
            required
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1 w-full rounded border border-gray-300 px-3 py-2 focus:border-tuerkis focus:outline-none"
          />
        </label>
        <label className="block">
          <span className="text-sm font-medium">Passwort</span>
          <input
            type="password"
            required
            autoComplete="current-password"
            value={passwort}
            onChange={(e) => setPasswort(e.target.value)}
            className="mt-1 w-full rounded border border-gray-300 px-3 py-2 focus:border-tuerkis focus:outline-none"
          />
        </label>
        {fehler && <p className="text-sm text-red-600">{fehler}</p>}
        <button
          type="submit"
          disabled={sendet}
          className="w-full rounded bg-tuerkis py-2 font-semibold text-white hover:bg-tuerkis-dunkel disabled:opacity-50"
        >
          {sendet ? 'Anmelden …' : 'Anmelden'}
        </button>
      </form>
    </div>
  )
}
