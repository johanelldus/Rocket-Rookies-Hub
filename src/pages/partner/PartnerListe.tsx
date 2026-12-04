import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { PARTNER_STATUS, PARTNER_STUFEN, stufeLabel, type Partner } from '../../lib/typen'
import { datum } from '../../lib/format'
import { eingabe, Fehler, knopfPrimaer, StatusBadge } from '../../components/Formular'
import { Logo } from '../../components/Logo'

// Partner + die Enddaten seiner Verträge (für die Spalte "Vertragsende")
type PartnerMitVertraegen = Partner & { vertrag: { ende: string | null }[] }

/** Spätestes Vertragsende eines Partners (oder null) */
function letztesVertragsende(p: PartnerMitVertraegen): string | null {
  const enden = p.vertrag.map((v) => v.ende).filter((e): e is string => !!e)
  return enden.length ? enden.sort().at(-1)! : null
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
      .select('*, vertrag(ende)')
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
              <div className="text-right text-sm">
                <StatusBadge status={p.status} />
                <p className="mt-1 text-gray-500">bis {datum(letztesVertragsende(p))}</p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
