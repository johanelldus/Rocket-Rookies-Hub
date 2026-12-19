import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { istSommer, type Wettkampf } from '../../lib/typen'
import { datum } from '../../lib/format'
import { aktuelleSaison } from '../../lib/saison'
import { eingabe, Fehler, Karte, knopfPrimaer, knopfSekundaer } from '../../components/Formular'
import { PlatzierungsUebersicht, useAktiveAthleten, useAlleErgebnisse } from './AuswertungBausteine'

type WettkampfMitAnzahl = Wettkampf & { wettkampf_ergebnis: { count: number }[] }

/** Saisonname (z. B. "2026/27") zu einem Datum */
export const saisonVon = (iso: string) => aktuelleSaison(iso).name

export function WettkampfListe() {
  const [wettkaempfe, setWettkaempfe] = useState<WettkampfMitAnzahl[]>([])
  const [fehler, setFehler] = useState<string | null>(null)
  const [saison, setSaison] = useState(aktuelleSaison().name)
  const [jahreszeit, setJahreszeit] = useState<'Winter' | 'Sommer'>('Winter')
  const { ergebnisse, fehler: ergebnisFehler } = useAlleErgebnisse()
  const aktiveAthleten = useAktiveAthleten()

  useEffect(() => {
    supabase
      .from('wettkampf')
      .select('*, wettkampf_ergebnis(count)')
      .order('datum', { ascending: false })
      .then(({ data, error }) => {
        if (error) setFehler(error.message)
        else setWettkaempfe(data as WettkampfMitAnzahl[])
      })
  }, [])

  const saisons = useMemo(
    () => [...new Set([aktuelleSaison().name, ...wettkaempfe.map((w) => saisonVon(w.datum))])].sort().reverse(),
    [wettkaempfe],
  )
  const gefiltert = wettkaempfe.filter(
    (w) => saisonVon(w.datum) === saison && (jahreszeit === 'Sommer') === istSommer(w.untergrund),
  )

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="kicker">Auswertung</p>
          <h1 className="text-3xl">Wettkämpfe</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/wettkaempfe/auswertung" className={knopfPrimaer}>
            Auswertung
          </Link>
          <Link to="/wettkaempfe/import" className={knopfSekundaer}>
            Importieren
          </Link>
          <Link to="/wettkaempfe/neu" className={knopfSekundaer}>
            Manuell
          </Link>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <select value={saison} onChange={(e) => setSaison(e.target.value)} className={`${eingabe} w-auto`}>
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
              onClick={() => setJahreszeit(j)}
              className={`px-4 py-2 text-sm font-bold uppercase ${jahreszeit === j ? 'bg-schwarz text-white' : 'bg-white'}`}
            >
              {j}
            </button>
          ))}
        </div>
      </div>

      <Fehler text={fehler ?? ergebnisFehler} />

      <Karte titel={`Platzierungen Winter ${saison}`}>
        {ergebnisse ? (
          <PlatzierungsUebersicht ergebnisse={ergebnisse} saison={saison} athleten={aktiveAthleten} />
        ) : (
          <p className="text-gray-500">Lädt …</p>
        )}
      </Karte>

      <Karte titel={`Wettkämpfe ${jahreszeit} ${saison}`}>
        {gefiltert.length === 0 ? (
          <p className="text-sm text-gray-500">Keine Wettkämpfe in diesem Zeitraum.</p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {gefiltert.map((w) => (
              <li key={w.id}>
                <Link
                  to={`/wettkaempfe/${w.id}`}
                  className="flex flex-wrap items-center gap-x-3 py-2 text-sm hover:bg-gray-50"
                >
                  <span className="w-24 font-bold">{datum(w.datum)}</span>
                  <span className="min-w-0 flex-1">
                    <strong>{w.art}</strong> · {w.name}
                    {w.ort && ` · ${w.ort}`}
                  </span>
                  <span className="text-xs text-gray-500">
                    {w.kategorie} · {w.untergrund} · {w.wettkampf_ergebnis[0]?.count ?? 0} Ergebnisse
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Karte>
    </div>
  )
}
