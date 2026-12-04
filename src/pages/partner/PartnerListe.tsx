import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { PARTNER_STATUS, PARTNER_STUFEN, stufeLabel, type Partner } from '../../lib/typen'
import { datum } from '../../lib/format'
import { eingabe, Fehler, knopfPrimaer, StatusBadge } from '../../components/Formular'
import { Logo } from '../../components/Logo'
import { Quote } from '../../components/Quote'
import type { LeistungStatus } from '../../lib/typen'

// Partner + Laufzeiten seiner Verträge
type Laufzeit = { beginn: string | null; ende: string | null }
type PartnerMitVertraegen = Partner & { vertrag: Laufzeit[]; leistung: { status: LeistungStatus }[] }

/**
 * Aktueller Vertrag eines Partners:
 * 1. ein Vertrag, der heute läuft, sonst
 * 2. der Vertrag mit dem spätesten Ende (bzw. irgendeiner, falls keiner ein Ende hat).
 */
function aktuellerVertrag(p: PartnerMitVertraegen): Laufzeit | null {
  if (p.vertrag.length === 0) return null
  const heute = new Date().toISOString().slice(0, 10)
  const laufend = p.vertrag.find((v) => (!v.beginn || v.beginn <= heute) && (!v.ende || v.ende >= heute))
  if (laufend) return laufend
  return [...p.vertrag].sort((a, b) => (a.ende ?? '').localeCompare(b.ende ?? '')).at(-1)!
}

/** "01.01.2026 – 31.12.2027" oder "kein Vertrag" */
function laufzeitText(p: PartnerMitVertraegen): string {
  const v = aktuellerVertrag(p)
  if (!v) return 'kein Vertrag'
  if (!v.beginn && !v.ende) return 'Laufzeit offen'
  if (!v.beginn) return `bis ${datum(v.ende)}`
  if (!v.ende) return `ab ${datum(v.beginn)}`
  return `${datum(v.beginn)} – ${datum(v.ende)}`
}

export function PartnerListe() {
  const [partner, setPartner] = useState<PartnerMitVertraegen[]>([])
  const [laedt, setLaedt] = useState(true)
  const [fehler, setFehler] = useState<string | null>(null)

  // Filter
  const [suche, setSuche] = useState('')
  const [status, setStatus] = useState('')
  const [stufe, setStufe] = useState('')

  useEffect(() => {
    supabase
      .from('partner')
      .select('*, vertrag(beginn, ende), leistung(status)')
      .order('name')
      .then(({ data, error }) => {
        if (error) setFehler(error.message)
        else setPartner(data as PartnerMitVertraegen[])
        setLaedt(false)
      })
  }, [])

  const gefiltert = useMemo(
    () =>
      partner.filter(
        (p) =>
          (!suche || p.name.toLowerCase().includes(suche.toLowerCase())) &&
          (!status || p.status === status) &&
          (!stufe || p.stufe === stufe),
      ),
    [partner, suche, status, stufe],
  )

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl text-lila">Partner</h1>
        <Link to="/partner/neu" className={knopfPrimaer}>
          + Partner
        </Link>
      </div>

      <div className="grid gap-2 sm:grid-cols-3">
        <input placeholder="Suchen …" value={suche} onChange={(e) => setSuche(e.target.value)} className={eingabe} />
        <select value={status} onChange={(e) => setStatus(e.target.value)} className={eingabe}>
          <option value="">Alle Status</option>
          {PARTNER_STATUS.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <select value={stufe} onChange={(e) => setStufe(e.target.value)} className={eingabe}>
          <option value="">Alle Stufen</option>
          {PARTNER_STUFEN.map((s) => (
            <option key={s.wert}>{s.wert}</option>
          ))}
        </select>
      </div>

      <Fehler text={fehler} />
      {laedt && <p className="text-gray-500">Lädt …</p>}
      {!laedt && gefiltert.length === 0 && (
        <p className="rounded-lg bg-white p-6 text-center text-gray-500">Keine Partner gefunden.</p>
      )}

      <ul className="divide-y divide-gray-100 overflow-hidden rounded-lg bg-white shadow-sm">
        {gefiltert.map((p) => (
          <li key={p.id}>
            <Link to={`/partner/${p.id}`} className="flex items-center gap-3 p-3 hover:bg-gray-50">
              <Logo pfad={p.logo_pfad} name={p.name} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{p.name}</p>
                <p className="truncate text-sm text-gray-500">{stufeLabel(p.stufe)}</p>
              </div>
              <div className="hidden sm:block">
                <Quote leistungen={p.leistung} kompakt />
              </div>
              <div className="text-right text-sm">
                <StatusBadge status={p.status} />
                <p className="mt-1 whitespace-nowrap text-gray-500">{laufzeitText(p)}</p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
