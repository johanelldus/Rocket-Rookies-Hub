import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { MEDIUM_ARTEN, type Veroeffentlichung } from '../../lib/typen'
import { datum } from '../../lib/format'
import { aktuelleSaison } from '../../lib/saison'
import { sichererLink } from '../../lib/sicherheit'
import { dateiOeffnen } from '../../lib/dateien'
import { datumFuerDatei, herunterladen, zuCsv } from '../../lib/export'
import { eingabe, Fehler, Karte, knopfPrimaer, knopfSekundaer } from '../../components/Formular'
import { PresseNav } from './PresseBausteine'

type MitPm = Veroeffentlichung & { pressemitteilung: { titel: string } | null }

const saisonVon = (iso: string) => aktuelleSaison(iso).name

/** Reporting / Pressespiegel: wann, wo, von wem etwas über uns erschienen ist */
export function Reporting() {
  const [liste, setListe] = useState<MitPm[]>([])
  const [saison, setSaison] = useState(aktuelleSaison().name)
  const [fehler, setFehler] = useState<string | null>(null)

  useEffect(() => {
    supabase
      .from('veroeffentlichung')
      .select('*, pressemitteilung(titel)')
      .order('datum', { ascending: false })
      .then(({ data, error }) => {
        if (error) setFehler(error.message)
        else setListe(data as MitPm[])
      })
  }, [])

  const saisons = useMemo(
    () => [...new Set([aktuelleSaison().name, ...liste.map((v) => saisonVon(v.datum))])].sort().reverse(),
    [liste],
  )
  const gefiltert = saison === 'alle' ? liste : liste.filter((v) => saisonVon(v.datum) === saison)

  // Zählungen
  const jeArt = MEDIUM_ARTEN.map((a) => ({ art: a, n: gefiltert.filter((v) => v.art === a).length })).filter((x) => x.n)
  const jeMedium = [
    ...gefiltert.reduce((m, v) => m.set(v.medium, (m.get(v.medium) ?? 0) + 1), new Map<string, number>()),
  ].sort((a, b) => b[1] - a[1])

  function csv() {
    const zeilen = gefiltert.map((v) => ({
      Datum: datum(v.datum),
      Medium: v.medium,
      Art: v.art,
      Titel: v.titel,
      Journalist: v.journalist,
      Link: v.link,
      Pressemitteilung: v.pressemitteilung?.titel,
      Nachweis: v.nachweis_pfad ? 'ja' : '',
      Notizen: v.notizen,
    }))
    herunterladen(
      `pressespiegel-${saison.replace('/', '-')}-${datumFuerDatei()}.csv`,
      zuCsv(zeilen),
      'text/csv;charset=utf-8',
    )
  }

  return (
    <div className="space-y-4">
      <div className="print:hidden">
        <PresseNav />
      </div>
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h1 className="text-3xl">
          Pressespiegel <span className="text-gray-500">{saison === 'alle' ? 'gesamt' : `Saison ${saison}`}</span>
        </h1>
        <div className="flex flex-wrap gap-2 print:hidden">
          <Link to="/presse/veroeffentlichung/neu" className={knopfPrimaer}>
            + Veröffentlichung
          </Link>
          <button onClick={csv} disabled={!gefiltert.length} className={knopfSekundaer}>
            CSV
          </button>
          <button onClick={() => window.print()} disabled={!gefiltert.length} className={knopfSekundaer}>
            Drucken / PDF
          </button>
        </div>
      </div>

      <div className="print:hidden">
        <select value={saison} onChange={(e) => setSaison(e.target.value)} className={`${eingabe} mt-0 w-auto`}>
          {saisons.map((s) => (
            <option key={s} value={s}>
              Saison {s}
            </option>
          ))}
          <option value="alle">Alle Saisons</option>
        </select>
      </div>

      <Fehler text={fehler} />

      {/* Kennzahlen */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-lg border-t-4 border-lila bg-white p-3 shadow-sm">
          <p className="text-xs font-bold uppercase tracking-wide text-gray-500">Veröffentlichungen</p>
          <p className="text-3xl font-bold">{gefiltert.length}</p>
        </div>
        {jeArt.map((x) => (
          <div key={x.art} className="rounded-lg bg-white p-3 shadow-sm">
            <p className="text-xs font-bold uppercase tracking-wide text-gray-500">{x.art}</p>
            <p className="text-3xl font-bold">{x.n}</p>
          </div>
        ))}
      </div>

      {jeMedium.length > 0 && (
        <Karte titel="Nach Medium">
          <ul className="flex flex-wrap gap-2 text-sm">
            {jeMedium.map(([m, n]) => (
              <li key={m} className="rounded bg-gray-100 px-2 py-1">
                <strong>{m}</strong> · {n}
              </li>
            ))}
          </ul>
        </Karte>
      )}

      <Karte titel="Alle Veröffentlichungen">
        {gefiltert.length === 0 ? (
          <p className="text-sm text-gray-500">Noch nichts erfasst.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase text-gray-500">
                <tr>
                  <th className="py-1 pr-3">Datum</th>
                  <th className="py-1 pr-3">Medium</th>
                  <th className="py-1 pr-3">Titel</th>
                  <th className="py-1 pr-3">Journalist/in</th>
                  <th className="py-1 pr-3">Zur PM</th>
                  <th className="py-1 print:hidden">Nachweis</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {gefiltert.map((v) => {
                  const link = sichererLink(v.link)
                  return (
                    <tr key={v.id} className="align-top">
                      <td className="py-1.5 pr-3 whitespace-nowrap">
                        <Link to={`/presse/veroeffentlichung/${v.id}`} className="font-bold hover:underline">
                          {datum(v.datum)}
                        </Link>
                      </td>
                      <td className="py-1.5 pr-3">
                        {v.medium} <span className="text-xs text-gray-500">({v.art})</span>
                      </td>
                      <td className="py-1.5 pr-3">
                        {link ? (
                          <a
                            href={link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-tuerkis-dunkel hover:underline"
                          >
                            {v.titel || link}
                          </a>
                        ) : (
                          (v.titel ?? '–')
                        )}
                      </td>
                      <td className="py-1.5 pr-3">{v.journalist ?? '–'}</td>
                      <td className="py-1.5 pr-3">
                        {v.pressemitteilung_id ? (
                          <Link to={`/presse/mitteilung/${v.pressemitteilung_id}`} className="hover:underline">
                            {v.pressemitteilung?.titel ?? 'PM'}
                          </Link>
                        ) : (
                          '–'
                        )}
                      </td>
                      <td className="py-1.5 print:hidden">
                        {v.nachweis_pfad ? (
                          <button
                            onClick={() => dateiOeffnen('nachweise', v.nachweis_pfad!)}
                            className="text-tuerkis-dunkel hover:underline"
                          >
                            öffnen
                          </button>
                        ) : (
                          '–'
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Karte>
    </div>
  )
}
