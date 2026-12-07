import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { datum } from '../../lib/format'
import { aktuelleSaison } from '../../lib/saison'
import { eingabe } from '../../components/Formular'
import type { VerlaufPunkt } from '../../components/Verlauf'
import { zahl, type AuswertungsFilter, type ErgebnisVoll } from '../../lib/wettkampf/auswertung'

/** Lädt alle Ergebnisse inkl. Wettkampf und Athletenname (für Gruppe und Profil) */
export function useAlleErgebnisse() {
  const [ergebnisse, setErgebnisse] = useState<ErgebnisVoll[] | null>(null)
  const [fehler, setFehler] = useState<string | null>(null)
  useEffect(() => {
    supabase
      .from('wettkampf_ergebnis')
      .select('*, wettkampf(*), athlet(vorname, nachname, aktiv)')
      .then(({ data, error }) => {
        if (error) setFehler(error.message)
        else setErgebnisse(data as ErgebnisVoll[])
      })
  }, [])
  return { ergebnisse, fehler }
}

/** Startwert: aktuelle Saison, Winter (Mai–Okt: Sommer) */
export function startFilter(): AuswertungsFilter {
  const monat = new Date().getMonth() + 1
  return { saison: aktuelleSaison().name, jahreszeit: monat >= 5 && monat <= 10 ? 'Sommer' : 'Winter', ohneTests: false }
}

/** Filterzeile: Saison, Winter/Sommer, Testwettkämpfe ein/aus */
export function FilterLeiste({
  saisons,
  filter,
  setze,
}: {
  saisons: string[]
  filter: AuswertungsFilter
  setze: (f: AuswertungsFilter) => void
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <select
        value={filter.saison}
        onChange={(e) => setze({ ...filter, saison: e.target.value })}
        className={`${eingabe} mt-0 w-auto`}
      >
        {saisons.map((s) => (
          <option key={s} value={s}>
            Saison {s}
          </option>
        ))}
      </select>
      <div className="flex overflow-hidden rounded border border-gray-300">
        {(['Winter', 'Sommer'] as const).map((j) => (
          <button
            key={j}
            onClick={() => setze({ ...filter, jahreszeit: j })}
            className={`px-4 py-2 text-sm font-bold uppercase ${filter.jahreszeit === j ? 'bg-schwarz text-white' : 'bg-white'}`}
          >
            {j}
          </button>
        ))}
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={filter.ohneTests}
          onChange={(e) => setze({ ...filter, ohneTests: e.target.checked })}
        />
        ohne Testwettkämpfe
      </label>
    </div>
  )
}

/**
 * Kennzahl-Kachel. Mit `gruppe` wird der Gruppenwert darunter gezeigt
 * und per Pfeil + Text (nicht nur Farbe) markiert, ob der Wert besser ist.
 */
export function Kachel({
  label,
  wert,
  einheit = '',
  gruppe,
  hoeherBesser = true,
  hinweis,
}: {
  label: string
  wert: number | null
  einheit?: string
  gruppe?: number | null
  hoeherBesser?: boolean
  hinweis?: string
}) {
  let vergleich: { text: string; besser: boolean } | null = null
  if (gruppe != null && wert != null && gruppe !== wert) {
    const besser = hoeherBesser ? wert > gruppe : wert < gruppe
    vergleich = { text: besser ? '▲ besser' : '▼ schwächer', besser }
  }
  return (
    <div className="rounded-lg bg-white p-3 shadow-sm">
      <p className="text-xs font-bold uppercase tracking-wide text-gray-500">{label}</p>
      <p className="text-2xl font-bold">{zahl(wert, einheit)}</p>
      {gruppe !== undefined && (
        <p className="text-xs text-gray-500">
          Gruppe {zahl(gruppe, einheit)}
          {vergleich && (
            <span className={`ml-1 font-bold ${vergleich.besser ? 'text-tuerkis-dunkel' : 'text-gray-700'}`}>
              {vergleich.text}
            </span>
          )}
        </p>
      )}
      {hinweis && <p className="text-xs text-gray-400">{hinweis}</p>}
    </div>
  )
}

/** Punkt für das Verlaufsdiagramm aus einem Wettkampf */
export function verlaufPunkt(e: ErgebnisVoll, wert: number): VerlaufPunkt {
  return {
    kurz: datum(e.wettkampf.datum).slice(0, 6),
    titel: `${datum(e.wettkampf.datum)} · ${e.wettkampf.art}${e.wettkampf.ort ? ` · ${e.wettkampf.ort}` : ''}`,
    wert,
  }
}
