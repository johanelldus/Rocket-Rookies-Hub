import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { datum } from '../../lib/format'
import { aktuelleSaison } from '../../lib/saison'
import { eingabe } from '../../components/Formular'
import type { VerlaufPunkt } from '../../components/Verlauf'
import {
  istOffiziellWinter,
  nachAthlet,
  platzierungen,
  saisonVon,
  zahl,
  type AuswertungsFilter,
  type ErgebnisVoll,
} from '../../lib/wettkampf/auswertung'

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

export type AthletKurz = { id: string; vorname: string; nachname: string }

/** Alle aktiven Athlet/innen – damit Tabellen auch Personen ohne Rennen zeigen */
export function useAktiveAthleten() {
  const [athleten, setAthleten] = useState<AthletKurz[]>([])
  useEffect(() => {
    supabase
      .from('athlet')
      .select('id, vorname, nachname')
      .eq('aktiv', true)
      .order('nachname')
      .then(({ data }) => setAthleten((data as AthletKurz[]) ?? []))
  }, [])
  return athleten
}

/**
 * Zeilen je Athlet/in: alle aktiven Athlet/innen plus alle (auch inaktive), die in `ergebnisse` vorkommen.
 * Wer keine Ergebnisse hat, bekommt eine leere Liste.
 */
export function zeilenJeAthlet(ergebnisse: ErgebnisVoll[], aktive: AthletKurz[]) {
  const gruppen = nachAthlet(ergebnisse)
  const zeilen = aktive.map((a) => ({ id: a.id, athlet: a as AthletKurz | null, liste: gruppen.get(a.id) ?? [] }))
  for (const [id, liste] of gruppen) {
    if (!aktive.some((a) => a.id === id))
      zeilen.push({ id, athlet: liste[0].athlet ? { id, ...liste[0].athlet } : null, liste })
  }
  return zeilen
}

/** Startwert: aktuelle Saison, Winter (Mai–Okt: Sommer) */
export function startFilter(): AuswertungsFilter {
  const monat = new Date().getMonth() + 1
  return {
    saison: aktuelleSaison().name,
    jahreszeit: monat >= 5 && monat <= 10 ? 'Sommer' : 'Winter',
    ohneTests: false,
  }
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

/**
 * Siege, Podien, Top 6, Top 10 – nur offizielle Winterwettkämpfe (keine Tests, kein Sommer).
 * Zählt für die gewählte Saison; darunter jeweils der Wert über alle Saisons.
 * Mit `mitAthleten` zusätzlich eine Tabelle je Athlet/in.
 */
export function PlatzierungsUebersicht({
  ergebnisse,
  saison,
  athleten,
}: {
  ergebnisse: ErgebnisVoll[]
  saison: string
  athleten?: AthletKurz[] // wenn gesetzt: Tabelle je Athlet/in (alle aktiven, auch ohne Rennen)
}) {
  const offiziell = ergebnisse.filter((e) => istOffiziellWinter(e.wettkampf))
  const inSaison = offiziell.filter((e) => saisonVon(e.wettkampf.datum) === saison)
  const p = platzierungen(inSaison)
  const alle = platzierungen(offiziell)

  const kacheln = [
    { label: 'Siege', wert: p.siege, gesamt: alle.siege },
    { label: 'Podien (Top 3)', wert: p.podien, gesamt: alle.podien },
    { label: 'Top 6', wert: p.top6, gesamt: alle.top6 },
    { label: 'Top 10', wert: p.top10, gesamt: alle.top10 },
  ]

  // Je Athlet/in (alle aktiven, auch ohne Rennen), sortiert nach Podien, Top 6, Top 10, dann Name
  const jeAthlet = zeilenJeAthlet(inSaison, athleten ?? [])
    .map((z) => ({ athlet: z.athlet, id: z.id, p: platzierungen(z.liste) }))
    .sort(
      (a, b) =>
        b.p.podien - a.p.podien ||
        b.p.top6 - a.p.top6 ||
        b.p.top10 - a.p.top10 ||
        b.p.rennen - a.p.rennen ||
        (a.athlet?.nachname ?? '').localeCompare(b.athlet?.nachname ?? ''),
    )

  return (
    <div className="space-y-3">
      <p className="text-xs text-gray-500">
        Nur offizielle Winterwettkämpfe (ohne Testwettkämpfe) · Platz in der Altersklasse · {p.rennen} Rennen in der
        Saison {saison}. Top 6 enthält die Podien, Top 10 enthält Top 6.
      </p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {kacheln.map((k) => (
          <div key={k.label} className="rounded-lg border-t-4 border-lila bg-white p-3 shadow-sm">
            <p className="text-xs font-bold uppercase tracking-wide text-gray-500">{k.label}</p>
            <p className="text-3xl font-bold">{k.wert}</p>
            <p className="text-xs text-gray-400">alle Saisons: {k.gesamt}</p>
          </div>
        ))}
      </div>

      {athleten && jeAthlet.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs uppercase text-gray-500">
              <tr>
                <th className="py-1 pr-3">Name</th>
                <th className="py-1 pr-3 text-right">Rennen</th>
                <th className="py-1 pr-3 text-right">Siege</th>
                <th className="py-1 pr-3 text-right">Podien</th>
                <th className="py-1 pr-3 text-right">Top 6</th>
                <th className="py-1 text-right">Top 10</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {jeAthlet.map(({ athlet, id, p: a }) => (
                <tr key={id}>
                  <td className="py-1.5 pr-3 font-bold">
                    <Link to={`/athleten/${id}?reiter=Wettkämpfe`} className="hover:underline">
                      {athlet ? `${athlet.vorname} ${athlet.nachname}` : '?'}
                    </Link>
                  </td>
                  <td className="py-1.5 pr-3 text-right tabular-nums">{a.rennen || '–'}</td>
                  <td className="py-1.5 pr-3 text-right tabular-nums">{a.siege || '–'}</td>
                  <td className="py-1.5 pr-3 text-right tabular-nums">{a.podien || '–'}</td>
                  <td className="py-1.5 pr-3 text-right tabular-nums">{a.top6 || '–'}</td>
                  <td className="py-1.5 text-right tabular-nums">{a.top10 || '–'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
