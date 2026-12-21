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
import { WettkampfListe } from './pages/wettkampf/WettkampfListe'
import { WettkampfImport } from './pages/wettkampf/WettkampfImport'
import { WettkampfDetail } from './pages/wettkampf/WettkampfDetail'
import { WettkampfFormular } from './pages/wettkampf/WettkampfFormular'
import { ErgebnisFormular } from './pages/wettkampf/ErgebnisFormular'
import { WettkampfAuswertung } from './pages/wettkampf/WettkampfAuswertung'
import { Redaktionsplan } from './pages/presse/Redaktionsplan'
import { Archiv } from './pages/presse/Archiv'
import { Reporting } from './pages/presse/Reporting'
import { PresseVorlage } from './pages/presse/PresseVorlage'
import { PmImport } from './pages/presse/PmImport'
import { PmAnsicht } from './pages/presse/PmAnsicht'
import { PmFormular } from './pages/presse/PmFormular'
import { VeroeffentlichungFormular } from './pages/presse/VeroeffentlichungFormular'
import { KanalAuswertung } from './pages/kanaele/KanalAuswertung'
import { KanalMonatFormular } from './pages/kanaele/KanalMonatFormular'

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

              {/* Wettkämpfe & Auswertung */}
              <Route path="/wettkaempfe" element={<WettkampfListe />} />
              <Route path="/wettkaempfe/import" element={<WettkampfImport />} />
              <Route path="/wettkaempfe/auswertung" element={<WettkampfAuswertung />} />
              <Route path="/wettkaempfe/neu" element={<WettkampfFormular />} />
              <Route path="/wettkaempfe/:id" element={<WettkampfDetail />} />
              <Route path="/wettkaempfe/:id/bearbeiten" element={<WettkampfFormular />} />
              <Route path="/wettkaempfe/:wettkampfId/ergebnis/neu" element={<ErgebnisFormular />} />
              <Route path="/ergebnis/:id" element={<ErgebnisFormular />} />

              {/* Presse */}
              <Route path="/presse" element={<Redaktionsplan />} />
              <Route path="/presse/archiv" element={<Archiv />} />
              <Route path="/presse/reporting" element={<Reporting />} />
              <Route path="/presse/vorlage" element={<PresseVorlage />} />
              <Route path="/presse/import" element={<PmImport />} />
              <Route path="/presse/mitteilung/neu" element={<PmFormular />} />
              <Route path="/presse/mitteilung/:id" element={<PmAnsicht />} />
              <Route path="/presse/mitteilung/:id/bearbeiten" element={<PmFormular />} />
              <Route path="/presse/veroeffentlichung/neu" element={<VeroeffentlichungFormular />} />
              <Route path="/presse/veroeffentlichung/:id" element={<VeroeffentlichungFormular />} />
              <Route path="/kanaele" element={<KanalAuswertung />} />
              <Route path="/kanaele/:kanal/:monat" element={<KanalMonatFormular />} />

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
