import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './auth/AuthProvider'
import { GeschuetzteRoute } from './auth/GeschuetzteRoute'
import { Layout } from './components/Layout'
import { Login } from './pages/Login'
import { Start } from './pages/Start'
import { PartnerListe } from './pages/partner/PartnerListe'
import { PartnerDetail } from './pages/partner/PartnerDetail'
import { PartnerFormular } from './pages/partner/PartnerFormular'
import { VertragFormular } from './pages/vertrag/VertragFormular'
import { LeistungsBoard } from './pages/leistung/LeistungsBoard'
import { LeistungFormular } from './pages/leistung/LeistungFormular'
import { KaderUebersicht } from './pages/athlet/KaderUebersicht'
import { AthletProfil } from './pages/athlet/AthletProfil'
import { AthletFormular } from './pages/athlet/AthletFormular'
import { Lehrgangsliste } from './pages/athlet/Lehrgangsliste'
import { Export } from './pages/Export'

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

              {/* Sponsoring */}
              <Route path="/partner" element={<PartnerListe />} />
              <Route path="/partner/neu" element={<PartnerFormular />} />
              <Route path="/partner/:id" element={<PartnerDetail />} />
              <Route path="/partner/:id/bearbeiten" element={<PartnerFormular />} />
              <Route path="/partner/:partnerId/vertrag/neu" element={<VertragFormular />} />
              <Route path="/vertrag/:id" element={<VertragFormular />} />
              <Route path="/leistungen" element={<LeistungsBoard />} />
              <Route path="/vertrag/:vertragId/leistung/neu" element={<LeistungFormular />} />
              <Route path="/leistung/:id" element={<LeistungFormular />} />

              {/* Athleten */}
              <Route path="/athleten" element={<KaderUebersicht />} />
              <Route path="/athleten/neu" element={<AthletFormular />} />
              <Route path="/athleten/:id" element={<AthletProfil />} />
              <Route path="/athleten/:id/bearbeiten" element={<AthletFormular />} />
              <Route path="/lehrgang" element={<Lehrgangsliste />} />

              {/* Export & Backup */}
              <Route path="/export" element={<Export />} />
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </HashRouter>
    </AuthProvider>
  )
}
