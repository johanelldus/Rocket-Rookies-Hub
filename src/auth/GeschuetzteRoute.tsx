import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from './AuthProvider'

/** Lässt nur eingeloggte Nutzer durch, alle anderen landen auf /login. */
export function GeschuetzteRoute() {
  const { session, laedt } = useAuth()
  const location = useLocation()

  if (laedt) return <p className="p-6 text-gray-500">Lädt …</p>
  if (!session) return <Navigate to="/login" replace state={{ von: location.pathname }} />
  return <Outlet />
}
