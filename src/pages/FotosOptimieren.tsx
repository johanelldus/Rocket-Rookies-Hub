// EINMALIGES WERKZEUG: verkleinert bereits hochgeladene Fotos und Logos.
// Nach erfolgreichem Durchlauf kann diese Datei samt Route (App.tsx) und
// Link (KaderUebersicht.tsx) wieder gelöscht werden.

import { useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { bildVerkleinern, dateiHochladen, dateiLoeschen, type Bucket } from '../lib/dateien'
import { Karte, knopfPrimaer } from '../components/Formular'

type Auftrag = {
  tabelle: 'athlet' | 'partner'
  spalte: 'foto_pfad' | 'logo_pfad'
  bucket: Bucket
  ordner: string
  id: string
  name: string
  pfad: string
}

type Ergebnis = { name: string; text: string; ok: boolean }

/** "uuid-mein_foto.jpg" → "mein_foto.jpg" */
function dateiname(pfad: string) {
  return (pfad.split('/').pop() ?? 'bild').replace(/^[0-9a-f-]{36}-/, '')
}

const kb = (bytes: number) => `${Math.round(bytes / 1024)} KB`

export function FotosOptimieren() {
  const [laeuft, setLaeuft] = useState(false)
  const [fertig, setFertig] = useState(false)
  const [ergebnisse, setErgebnisse] = useState<Ergebnis[]>([])
  const [fortschritt, setFortschritt] = useState({ aktuell: 0, gesamt: 0 })

  const melden = (e: Ergebnis) => setErgebnisse((alt) => [...alt, e])

  async function starten() {
    setLaeuft(true)
    setErgebnisse([])

    // 1. Alle Bilder einsammeln
    const [athleten, partner] = await Promise.all([
      supabase.from('athlet').select('id, vorname, nachname, foto_pfad').not('foto_pfad', 'is', null),
      supabase.from('partner').select('id, name, logo_pfad').not('logo_pfad', 'is', null),
    ])
    const auftraege: Auftrag[] = [
      ...(athleten.data ?? []).map((a) => ({
        tabelle: 'athlet' as const,
        spalte: 'foto_pfad' as const,
        bucket: 'athleten-fotos' as const,
        ordner: 'athlet',
        id: a.id,
        name: `${a.vorname} ${a.nachname}`,
        pfad: a.foto_pfad as string,
      })),
      ...(partner.data ?? []).map((p) => ({
        tabelle: 'partner' as const,
        spalte: 'logo_pfad' as const,
        bucket: 'logos' as const,
        ordner: 'partner',
        id: p.id,
        name: `Logo ${p.name}`,
        pfad: p.logo_pfad as string,
      })),
    ]
    setFortschritt({ aktuell: 0, gesamt: auftraege.length })

    // 2. Nacheinander verarbeiten
    for (const [i, a] of auftraege.entries()) {
      setFortschritt({ aktuell: i + 1, gesamt: auftraege.length })
      try {
        const { data: blob, error } = await supabase.storage.from(a.bucket).download(a.pfad)
        if (error || !blob) throw new Error(error?.message ?? 'Download fehlgeschlagen')

        const original = new File([blob], dateiname(a.pfad), { type: blob.type })
        const klein = await bildVerkleinern(original)
        if (klein === original) {
          melden({ name: a.name, text: `schon klein (${kb(original.size)}) – übersprungen`, ok: true })
          continue
        }

        // Erst neu hochladen und umstellen, dann Original löschen
        const neuerPfad = await dateiHochladen(a.bucket, a.ordner, klein)
        const { error: dbFehler } = await supabase
          .from(a.tabelle)
          .update({ [a.spalte]: neuerPfad })
          .eq('id', a.id)
        if (dbFehler) {
          await dateiLoeschen(a.bucket, neuerPfad) // Aufräumen, Original bleibt erhalten
          throw new Error(dbFehler.message)
        }
        await dateiLoeschen(a.bucket, a.pfad)
        melden({ name: a.name, text: `${kb(original.size)} → ${kb(klein.size)}`, ok: true })
      } catch (err) {
        melden({ name: a.name, text: `Fehler: ${(err as Error).message} (Original unverändert)`, ok: false })
      }
    }
    setLaeuft(false)
    setFertig(true)
  }

  return (
    <div className="space-y-4">
      <Link to="/athleten" className="text-sm text-gray-500 hover:text-gray-900">
        ← Kader
      </Link>
      <h1 className="text-2xl text-lila">Fotos optimieren</h1>

      <Karte>
        <p className="text-sm text-gray-700">
          Verkleinert alle bereits hochgeladenen Athletenfotos und Partnerlogos auf max. 512 px. Das Original wird
          erst gelöscht, wenn die verkleinerte Version gespeichert ist. Bitte die Seite während des Durchlaufs offen
          lassen.
        </p>
        <div className="mt-4 flex items-center gap-4">
          <button onClick={starten} disabled={laeuft || fertig} className={knopfPrimaer}>
            {laeuft ? 'Läuft …' : fertig ? 'Fertig' : 'Jetzt optimieren'}
          </button>
          {fortschritt.gesamt > 0 && (
            <span className="text-sm text-gray-600">
              {fortschritt.aktuell} / {fortschritt.gesamt}
            </span>
          )}
        </div>
      </Karte>

      {ergebnisse.length > 0 && (
        <Karte titel="Ergebnis">
          <ul className="divide-y divide-gray-100 text-sm">
            {ergebnisse.map((e, i) => (
              <li key={i} className="flex justify-between gap-3 py-1.5">
                <span>{e.name}</span>
                <span className={e.ok ? 'text-gray-600' : 'text-red-700'}>{e.text}</span>
              </li>
            ))}
          </ul>
        </Karte>
      )}
    </div>
  )
}
