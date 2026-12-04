import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import type { Athlet, AthletKontaktTyp } from '../../lib/typen'
import { jahrgang, vollstaendigkeit } from '../../lib/athleten'
import { eingabe, Fehler, knopfPrimaer } from '../../components/Formular'
import { AmpelPunkt } from '../../components/AmpelPunkt'
import { Foto } from '../../components/Foto'

type AthletMitKontakten = Athlet & { athlet_kontakt: { typ: AthletKontaktTyp; ist_notfallkontakt: boolean }[] }

/** Sortierte, eindeutige Werte eines Feldes (für Filter-Auswahl) */
function werte(liste: AthletMitKontakten[], feld: (a: AthletMitKontakten) => string | number | null) {
  return [...new Set(liste.map(feld).filter((w) => w !== null && w !== ''))].sort() as (string | number)[]
}

export function KaderUebersicht() {
  const [athleten, setAthleten] = useState<AthletMitKontakten[]>([])
  const [laedt, setLaedt] = useState(true)
  const [fehler, setFehler] = useState<string | null>(null)

  const [ansicht, setAnsicht] = useState<'kacheln' | 'tabelle'>('kacheln')
  const [suche, setSuche] = useState('')
  const [gruppe, setGruppe] = useState('')
  const [jg, setJg] = useState('')
  const [kader, setKader] = useState('')
  const [inaktiveZeigen, setInaktiveZeigen] = useState(false)

  useEffect(() => {
    supabase
      .from('athlet')
      .select('*, athlet_kontakt(typ, ist_notfallkontakt)')
      .order('nachname')
      .order('vorname')
      .then(({ data, error }) => {
        if (error) setFehler(error.message)
        else setAthleten(data as AthletMitKontakten[])
        setLaedt(false)
      })
  }, [])

  const gefiltert = useMemo(
    () =>
      athleten.filter(
        (a) =>
          (inaktiveZeigen || a.aktiv) &&
          (!suche || `${a.vorname} ${a.nachname}`.toLowerCase().includes(suche.toLowerCase())) &&
          (!gruppe || a.trainingsgruppe === gruppe) &&
          (!jg || String(jahrgang(a.geburtsdatum)) === jg) &&
          (!kader || a.kaderstatus === kader),
      ),
    [athleten, suche, gruppe, jg, kader, inaktiveZeigen],
  )

  const ampel = (a: AthletMitKontakten) =>
    vollstaendigkeit(a, a.athlet_kontakt).ampel

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl text-lila">Kader</h1>
        <div className="flex items-center gap-3">
          {/* Einmaliges Werkzeug – nach Gebrauch wieder entfernen */}
          <Link to="/fotos-optimieren" className="text-sm text-gray-500 underline hover:text-gray-900">
            Fotos optimieren
          </Link>
          <Link to="/athleten/neu" className={knopfPrimaer}>
            + Athlet/in
          </Link>
        </div>
      </div>

      <div className="grid gap-2 sm:grid-cols-4">
        <input placeholder="Suchen …" value={suche} onChange={(e) => setSuche(e.target.value)} className={eingabe} />
        <select value={gruppe} onChange={(e) => setGruppe(e.target.value)} className={eingabe}>
          <option value="">Alle Trainingsgruppen</option>
          {werte(athleten, (a) => a.trainingsgruppe).map((w) => (
            <option key={w}>{w}</option>
          ))}
        </select>
        <select value={jg} onChange={(e) => setJg(e.target.value)} className={eingabe}>
          <option value="">Alle Jahrgänge</option>
          {werte(athleten, (a) => jahrgang(a.geburtsdatum)).map((w) => (
            <option key={w}>{w}</option>
          ))}
        </select>
        <select value={kader} onChange={(e) => setKader(e.target.value)} className={eingabe}>
          <option value="">Alle Kaderstatus</option>
          {werte(athleten, (a) => a.kaderstatus).map((w) => (
            <option key={w}>{w}</option>
          ))}
        </select>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={inaktiveZeigen} onChange={(e) => setInaktiveZeigen(e.target.checked)} />
          Inaktive anzeigen
        </label>
        <div className="flex overflow-hidden rounded border border-gray-300">
          {(['kacheln', 'tabelle'] as const).map((a) => (
            <button
              key={a}
              onClick={() => setAnsicht(a)}
              className={`px-3 py-1 capitalize ${ansicht === a ? 'bg-lila text-white' : 'bg-white'}`}
            >
              {a}
            </button>
          ))}
        </div>
      </div>

      <Fehler text={fehler} />
      {laedt && <p className="text-gray-500">Lädt …</p>}
      {!laedt && gefiltert.length === 0 && (
        <p className="rounded-lg bg-white p-6 text-center text-gray-500">Keine Athlet/innen gefunden.</p>
      )}

      {ansicht === 'kacheln' ? (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {gefiltert.map((a) => (
            <li key={a.id}>
              <Link
                to={`/athleten/${a.id}`}
                className={`relative flex flex-col items-center gap-2 rounded-lg bg-white p-4 text-center shadow-sm hover:shadow ${
                  a.aktiv ? '' : 'opacity-50'
                }`}
              >
                <span className="absolute right-2 top-2">
                  <AmpelPunkt ampel={ampel(a)} />
                </span>
                <Foto pfad={a.foto_pfad} name={`${a.vorname} ${a.nachname}`} groesse="h-16 w-16" />
                <p className="font-semibold leading-tight">
                  {a.vorname} {a.nachname}
                </p>
                <p className="text-xs text-gray-500">
                  {[jahrgang(a.geburtsdatum), a.trainingsgruppe, a.kaderstatus].filter(Boolean).join(' · ') || '–'}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="overflow-x-auto rounded-lg bg-white shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50 text-xs uppercase text-gray-500">
              <tr>
                <th className="p-3"></th>
                <th className="p-3">Name</th>
                <th className="p-3">Jg.</th>
                <th className="p-3">Gruppe</th>
                <th className="p-3">Kader</th>
                <th className="p-3">Verein</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {gefiltert.map((a) => (
                <tr key={a.id} className={a.aktiv ? '' : 'opacity-50'}>
                  <td className="p-3">
                    <AmpelPunkt ampel={ampel(a)} />
                  </td>
                  <td className="p-3 font-semibold">
                    <Link to={`/athleten/${a.id}`} className="hover:underline">
                      {a.nachname}, {a.vorname}
                    </Link>
                  </td>
                  <td className="p-3">{jahrgang(a.geburtsdatum) ?? '–'}</td>
                  <td className="p-3">{a.trainingsgruppe ?? '–'}</td>
                  <td className="p-3">{a.kaderstatus ?? '–'}</td>
                  <td className="p-3">{a.verein ?? '–'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
