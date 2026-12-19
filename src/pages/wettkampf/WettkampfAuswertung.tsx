import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Fehler, Karte } from '../../components/Formular'
import { Verlauf } from '../../components/Verlauf'
import {
  chronologisch,
  filtern,
  kennzahlen,
  saisonsAus,
  zahl,
  type ErgebnisVoll,
  type Kennzahlen,
} from '../../lib/wettkampf/auswertung'
import {
  FilterLeiste,
  Kachel,
  startFilter,
  useAktiveAthleten,
  useAlleErgebnisse,
  verlaufPunkt,
  zeilenJeAthlet,
} from './AuswertungBausteine'

/** Spalten der Gruppentabelle: Wert, Einheit, Sortierrichtung */
const SPALTEN: { key: keyof Kennzahlen; label: string; einheit: string; hoeherBesser: boolean }[] = [
  { key: 'rennen', label: 'Rennen', einheit: '', hoeherBesser: true },
  { key: 'treffer', label: 'Treffer', einheit: ' %', hoeherBesser: true },
  { key: 'trefferLiegend', label: 'Liegend', einheit: ' %', hoeherBesser: true },
  { key: 'trefferStehend', label: 'Stehend', einheit: ' %', hoeherBesser: true },
  { key: 'nullerQuote', label: 'Nuller', einheit: ' %', hoeherBesser: true },
  { key: 'laufRueckstand', label: 'Ø Lauf-Rückst.', einheit: ' %', hoeherBesser: false },
  { key: 'rueckstand', label: 'Ø Rückst.', einheit: ' %', hoeherBesser: false },
  { key: 'platzRelativ', label: 'Ø Platz rel.', einheit: ' %', hoeherBesser: false },
  { key: 'bestPlatz', label: 'Bester Platz', einheit: '', hoeherBesser: false },
  { key: 'punkte', label: 'DP-Punkte', einheit: '', hoeherBesser: true },
]

/** Gruppenauswertung: Kennzahlen der Gruppe, Tabelle je Athlet/in, Verlauf je Wettkampf */
export function WettkampfAuswertung() {
  const { ergebnisse, fehler } = useAlleErgebnisse()
  const [filter, setFilter] = useState(startFilter)
  const [sortierung, setSortierung] = useState<keyof Kennzahlen>('treffer')
  const aktiveAthleten = useAktiveAthleten()

  const auswahl = useMemo(() => filtern(ergebnisse ?? [], filter), [ergebnisse, filter])
  const gruppe = useMemo(() => kennzahlen(auswahl), [auswahl])

  // Je Athlet/in – alle aktiven, auch ohne Rennen im Zeitraum (stehen dann unten)
  const zeilen = useMemo(() => {
    const spalte = SPALTEN.find((s) => s.key === sortierung)!
    return zeilenJeAthlet(auswahl, aktiveAthleten)
      .map((z) => ({ id: z.id, athlet: z.athlet, k: kennzahlen(z.liste) }))
      .sort((a, b) => {
        const va = a.k[sortierung],
          vb = b.k[sortierung]
        if (va == null) return 1
        if (vb == null) return -1
        return spalte.hoeherBesser ? vb - va : va - vb
      })
  }, [auswahl, sortierung, aktiveAthleten])

  // Verlauf: Gruppenwerte je Wettkampf
  const jeWettkampf = useMemo(() => {
    const map = new Map<string, ErgebnisVoll[]>()
    for (const e of chronologisch(auswahl)) map.set(e.wettkampf_id, [...(map.get(e.wettkampf_id) ?? []), e])
    return [...map.values()].map((liste) => ({ erstes: liste[0], k: kennzahlen(liste) }))
  }, [auswahl])

  if (fehler) return <Fehler text={fehler} />
  if (!ergebnisse) return <p className="text-gray-500">Lädt …</p>

  const trefferVerlauf = jeWettkampf.filter((w) => w.k.treffer != null).map((w) => verlaufPunkt(w.erstes, w.k.treffer!))
  const laufVerlauf = jeWettkampf
    .filter((w) => w.k.laufRueckstand != null)
    .map((w) => verlaufPunkt(w.erstes, w.k.laufRueckstand!))

  return (
    <div className="space-y-4">
      <Link to="/wettkaempfe" className="text-sm text-gray-500 hover:text-gray-900">
        ← Wettkämpfe
      </Link>
      <div>
        <p className="kicker">Auswertung</p>
        <h1 className="text-3xl">Gruppe</h1>
      </div>

      <FilterLeiste saisons={saisonsAus(ergebnisse)} filter={filter} setze={setFilter} />

      {auswahl.length === 0 ? (
        <Karte>
          <p className="text-sm text-gray-500">Keine Ergebnisse für diesen Zeitraum.</p>
        </Karte>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <Kachel label="Wettkämpfe" wert={jeWettkampf.length} hinweis={`${gruppe.rennen} Ergebnisse im Ziel`} />
            <Kachel label="Trefferquote" wert={gruppe.treffer} einheit=" %" hinweis={`${gruppe.schuss} Schuss`} />
            <Kachel label="Liegend" wert={gruppe.trefferLiegend} einheit=" %" />
            <Kachel label="Stehend" wert={gruppe.trefferStehend} einheit=" %" />
            <Kachel label="Null-Fehler-Einlagen" wert={gruppe.nullerQuote} einheit=" %" />
            <Kachel label="Ø Lauf-Rückstand" wert={gruppe.laufRueckstand} einheit=" %" hinweis="auf beste Laufzeit" />
          </div>

          <Karte titel="Athlet/innen">
            <p className="mb-2 text-xs text-gray-500">Spaltenkopf antippen zum Sortieren.</p>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-xs uppercase text-gray-500">
                  <tr>
                    <th className="py-1 pr-3">Name</th>
                    {SPALTEN.map((s) => (
                      <th key={s.key} className="py-1 pr-3 whitespace-nowrap">
                        <button
                          onClick={() => setSortierung(s.key)}
                          className={`uppercase ${sortierung === s.key ? 'font-bold text-lila' : ''}`}
                        >
                          {s.label}
                          {sortierung === s.key && ' ▾'}
                        </button>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {zeilen.map((z) => (
                    <tr key={z.id}>
                      <td className="py-1.5 pr-3 font-bold whitespace-nowrap">
                        <Link to={`/athleten/${z.id}?reiter=Wettkämpfe`} className="hover:underline">
                          {z.athlet ? `${z.athlet.vorname} ${z.athlet.nachname}` : '?'}
                        </Link>
                      </td>
                      {SPALTEN.map((s) => (
                        <td key={s.key} className="py-1.5 pr-3">
                          {zahl(z.k[s.key], s.einheit)}
                        </td>
                      ))}
                    </tr>
                  ))}
                  <tr className="border-t-2 border-gray-300 font-bold">
                    <td className="py-1.5 pr-3">Gruppe</td>
                    {SPALTEN.map((s) => (
                      <td key={s.key} className="py-1.5 pr-3">
                        {s.key === 'punkte' ? '' : zahl(gruppe[s.key], s.einheit)}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="mt-2 text-xs text-gray-500">
              Platz rel. = Platz ÷ Teilnehmer der Altersklasse (10 % = vorderstes Zehntel). Lauf-Rückstand = Abstand zur
              besten Laufzeit der Altersklasse (Netto-Laufzeit, wenn erfasst).
            </p>
          </Karte>

          <Karte titel="Trefferquote der Gruppe je Wettkampf (%)">
            <Verlauf
              punkte={trefferVerlauf}
              einheit=" %"
              referenz={gruppe.treffer}
              referenzLabel="Ø Saison"
              yMax={100}
            />
          </Karte>
          <Karte titel="Ø Lauf-Rückstand der Gruppe je Wettkampf (%)">
            <p className="mb-1 text-xs text-gray-500">Niedriger ist besser.</p>
            <Verlauf punkte={laufVerlauf} einheit=" %" referenz={gruppe.laufRueckstand} referenzLabel="Ø Saison" />
          </Karte>
        </>
      )}
    </div>
  )
}
