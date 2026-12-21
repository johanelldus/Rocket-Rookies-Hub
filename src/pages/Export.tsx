import { useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { datumFuerDatei, herunterladen, zuCsv } from '../lib/export'
import { datum } from '../lib/format'
import { Fehler, Karte, knopfPrimaer, knopfSekundaer } from '../components/Formular'

// Alle Tabellen des Hubs – bei neuen Tabellen hier ergänzen
const TABELLEN = [
  'partner',
  'partner_kontakt',
  'vertrag',
  'leistung',
  'gegenleistung_sponsor',
  'athlet',
  'athlet_kontakt',
  'wettkampf',
  'wettkampf_ergebnis',
  'presse_ordner',
  'pressemitteilung',
  'veroeffentlichung',
  'presse_vorlage',
  'kanal_monat',
] as const

const LETZTES_BACKUP = 'rr-hub-letztes-backup'

async function tabelleLaden(tabelle: string) {
  const { data, error } = await supabase.from(tabelle).select('*').order('created_at')
  if (error) throw new Error(`${tabelle}: ${error.message}`)
  return data as Record<string, unknown>[]
}

export function Export() {
  const [laeuft, setLaeuft] = useState(false)
  const [fehler, setFehler] = useState<string | null>(null)
  const [letztes, setLetztes] = useState(localStorage.getItem(LETZTES_BACKUP))

  async function jsonBackup() {
    setLaeuft(true)
    setFehler(null)
    try {
      const daten: Record<string, unknown[]> = {}
      for (const t of TABELLEN) daten[t] = await tabelleLaden(t)
      const backup = { erstellt_am: new Date().toISOString(), version: 1, tabellen: daten }
      herunterladen(`rr-hub-backup-${datumFuerDatei()}.json`, JSON.stringify(backup, null, 2), 'application/json')
      const jetzt = datumFuerDatei()
      localStorage.setItem(LETZTES_BACKUP, jetzt)
      setLetztes(jetzt)
    } catch (err) {
      setFehler((err as Error).message)
    }
    setLaeuft(false)
  }

  async function csvExport(tabelle: string) {
    setFehler(null)
    try {
      const zeilen = await tabelleLaden(tabelle)
      herunterladen(`rr-hub-${tabelle}-${datumFuerDatei()}.csv`, zuCsv(zeilen), 'text/csv;charset=utf-8')
    } catch (err) {
      setFehler((err as Error).message)
    }
  }

  return (
    <div className="space-y-4">
      <h1 className="text-3xl">Export & Backup</h1>
      <Fehler text={fehler} />

      <Karte titel="Komplettes Backup">
        <p className="text-sm text-gray-700">
          Alle Tabellen in einer JSON-Datei. Dateien (Logos, PDFs, Fotos, Nachweise) sind nicht enthalten, nur deren
          Pfade.
        </p>
        <p className="mt-2 rounded bg-amber-50 p-2 text-sm text-amber-800">
          Das Backup enthält Kontaktdaten Minderjähriger: nur verschlüsselt bzw. an einem geschützten Ort ablegen,
          nicht per Mail verschicken, nie ins GitHub-Repo.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button onClick={jsonBackup} disabled={laeuft} className={knopfPrimaer}>
            {laeuft ? 'Erstellt …' : 'Backup herunterladen'}
          </button>
          <span className="text-sm text-gray-500">
            Letztes Backup (auf diesem Gerät): {letztes ? datum(letztes) : 'noch keins'}
          </span>
        </div>
      </Karte>

      <Karte titel="Einzelne Tabellen als CSV">
        <p className="mb-3 text-sm text-gray-700">Für Excel (Semikolon-getrennt, Umlaute korrekt).</p>
        <div className="flex flex-wrap gap-2">
          {TABELLEN.map((t) => (
            <button key={t} onClick={() => csvExport(t)} className={knopfSekundaer}>
              {t}
            </button>
          ))}
        </div>
      </Karte>

      <Karte titel="Lehrgang">
        <p className="mb-3 text-sm text-gray-700">
          Teilnehmerliste mit Name, Jahrgang, Notfallkontakt und Größen als CSV oder PDF.
        </p>
        <Link to="/lehrgang" className={knopfPrimaer}>
          Lehrgangsliste erstellen
        </Link>
      </Karte>
    </div>
  )
}
