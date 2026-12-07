import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { istSommer, type Wettkampf, type WettkampfErgebnis } from '../../lib/typen'
import { datum, zeitText } from '../../lib/format'
import { Fehler, Karte, knopfSekundaer } from '../../components/Formular'

type ErgebnisMitAthlet = WettkampfErgebnis & { athlet: { vorname: string; nachname: string } | null }

/** Ein Wettkampf mit den Ergebnissen der eigenen Athlet/innen */
export function WettkampfDetail() {
  const { id } = useParams()
  const [wk, setWk] = useState<Wettkampf | null>(null)
  const [ergebnisse, setErgebnisse] = useState<ErgebnisMitAthlet[]>([])
  const [fehler, setFehler] = useState<string | null>(null)

  useEffect(() => {
    Promise.all([
      supabase.from('wettkampf').select('*').eq('id', id).single(),
      supabase.from('wettkampf_ergebnis').select('*, athlet(vorname, nachname)').eq('wettkampf_id', id),
    ]).then(([w, e]) => {
      const err = w.error ?? e.error
      if (err) return setFehler(err.message)
      setWk(w.data as Wettkampf)
      // Sortierung: Altersklasse, dann Platz (DNF/DNS/DSQ ans Ende)
      const liste = (e.data as ErgebnisMitAthlet[]).sort(
        (a, b) => (a.altersklasse ?? '').localeCompare(b.altersklasse ?? '') || (a.platz ?? 999) - (b.platz ?? 999),
      )
      setErgebnisse(liste)
    })
  }, [id])

  if (fehler) return <Fehler text={fehler} />
  if (!wk) return <p className="text-gray-500">Lädt …</p>

  const auflage = wk.auflage ?? ''

  return (
    <div className="space-y-4">
      <Link to="/wettkaempfe" className="text-sm text-gray-500 hover:text-gray-900">
        ← Wettkämpfe
      </Link>

      <Karte>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="kicker">
              {wk.kategorie} · {istSommer(wk.untergrund) ? 'Sommer' : 'Winter'}
            </p>
            <h1 className="text-3xl">
              {wk.art} {wk.ort && <span className="text-gray-500">· {wk.ort}</span>}
            </h1>
            <p className="text-sm text-gray-600">
              {datum(wk.datum)} · {wk.name} · {wk.untergrund}
              {auflage && ` · Auflage ${auflage.toUpperCase().split('').join('-')}`}
              {wk.strafrunde_s != null && ` · Strafrunde ${String(wk.strafrunde_s).replace('.', ',')} s`}
            </p>
            {wk.notizen && <p className="mt-2 whitespace-pre-wrap text-sm">{wk.notizen}</p>}
            {wk.quelle && <p className="mt-1 text-xs text-gray-400">Quelle: {wk.quelle}</p>}
          </div>
          <Link to={`/wettkaempfe/${wk.id}/bearbeiten`} className={knopfSekundaer}>
            Bearbeiten
          </Link>
        </div>
      </Karte>

      <Karte
        titel={`Ergebnisse (${ergebnisse.length})`}
        aktion={
          <Link to={`/wettkaempfe/${wk.id}/ergebnis/neu`} className="text-sm font-bold text-tuerkis-dunkel">
            + Ergebnis
          </Link>
        }
      >
        {ergebnisse.length === 0 ? (
          <p className="text-sm text-gray-500">Noch keine Ergebnisse.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase text-gray-500">
                <tr>
                  <th className="py-1 pr-3">Name</th>
                  <th className="py-1 pr-3">Klasse</th>
                  <th className="py-1 pr-3">Platz</th>
                  <th className="py-1 pr-3">Schießen</th>
                  <th className="py-1 pr-3">Laufzeit</th>
                  <th className="py-1 pr-3">Laufrang</th>
                  <th className="py-1 pr-3">Gesamt</th>
                  <th className="py-1">Rückstand</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {ergebnisse.map((e) => (
                  <tr key={e.id}>
                    <td className="py-1.5 pr-3 font-bold">
                      <Link to={`/ergebnis/${e.id}`} className="hover:underline">
                        {e.athlet ? `${e.athlet.vorname} ${e.athlet.nachname}` : '?'}
                      </Link>
                    </td>
                    <td className="py-1.5 pr-3">{e.altersklasse ?? '–'}</td>
                    <td className="py-1.5 pr-3">
                      {e.status === 'Ziel' ? `${e.platz ?? '–'}${e.teilnehmer ? `/${e.teilnehmer}` : ''}` : e.status}
                    </td>
                    <td className="py-1.5 pr-3 whitespace-nowrap">
                      {e.fehler
                        ? e.fehler.map((f, i) => (
                            <span key={i} className="mr-1.5" title={auflage[i] === 's' ? 'stehend' : 'liegend'}>
                              <span className="text-xs text-gray-400">{(auflage[i] ?? '?').toUpperCase()}</span>
                              <span className={f === 0 ? 'text-tuerkis-dunkel' : 'font-bold'}>{f}</span>
                            </span>
                          ))
                        : '–'}
                    </td>
                    <td className="py-1.5 pr-3">{zeitText(e.netto_laufzeit_s ?? e.laufzeit_s)}</td>
                    <td className="py-1.5 pr-3">{e.laufrang ?? '–'}</td>
                    <td className="py-1.5 pr-3">{zeitText(e.gesamtzeit_s)}</td>
                    <td className="py-1.5 whitespace-nowrap">
                      {e.rueckstand_s != null ? `${zeitText(e.rueckstand_s, true)} (${e.rueckstand_prozent ?? '–'} %)` : '–'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Karte>
    </div>
  )
}
