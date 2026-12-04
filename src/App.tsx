import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './auth/AuthProvider'
import { GeschuetzteRoute } from './auth/GeschuetzteRoute'
import { Layout } from './components/Layout'
import { Login } from './pages/Login'
import { Start } from './pages/Start'

// HashRouter: URLs sehen aus wie .../#/partner – nötig, weil GitHub Pages keine Server-Rewrites kann.
export default function App() {
  return (
    <AuthProvider>
      <HashRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route element={<GeschuetzteRoute />}>
            <Route element={<Layout />}>
              <Route path="/" element={<Start />} />
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </HashRouter>
    </AuthProvider>
  )
}
