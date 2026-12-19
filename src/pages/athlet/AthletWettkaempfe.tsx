import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Fehler, Karte } from '../../components/Formular'
import { Verlauf } from '../../components/Verlauf'
import { datum, zeitText } from '../../lib/format'
import {
  chronologisch,
  filtern,
  kennzahlen,
  saisonsAus,
  trefferquoteRennen,
  zahl,
} from '../../lib/wettkampf/auswertung'
import {
  FilterLeiste,
  Kachel,
  PlatzierungsUebersicht,
  startFilter,
  useAlleErgebnisse,
  verlaufPunkt,
} from '../wettkampf/AuswertungBausteine'

/** Reiter „Wettkämpfe“ im Athletenprofil: Kennzahlen im Vergleich zur Gruppe, Verlauf, Rennliste */
export function AthletWettkaempfe({ athletId }: { athletId: string }) {
  const { ergebnisse, fehler } = useAlleErgebnisse()
  const [filter, setFilter] = useState(startFilter)

  const imZeitraum = useMemo(() => filtern(ergebnisse ?? [], filter), [ergebnisse, filter])
  const eigene = useMemo(
    () => chronologisch(imZeitraum.filter((e) => e.athlet_id === athletId)),
    [imZeitraum, athletId],
  )
  const k = useMemo(() => kennzahlen(eigene), [eigene])
  const g = useMemo(() => kennzahlen(imZeitraum), [imZeitraum])

  if (fehler) return <Fehler text={fehler} />
  if (!ergebnisse) return <p className="text-gray-500">Lädt …</p>

  const trefferVerlauf = eigene.flatMap((e) => {
    const t = trefferquoteRennen(e)
    return t == null ? [] : [verlaufPunkt(e, t)]
  })
  const laufVerlauf = eigene.flatMap((e) =>
    e.status === 'Ziel' && e.lauf_rueckstand_prozent != null ? [verlaufPunkt(e, e.lauf_rueckstand_prozent)] : [],
  )

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <FilterLeiste saisons={saisonsAus(ergebnisse)} filter={filter} setze={setFilter} />
        <Link to="/wettkaempfe/auswertung" className="text-sm font-bold text-tuerkis-dunkel">
          Gruppenauswertung →
        </Link>
      </div>

      <Karte titel={`Platzierungen Winter ${filter.saison}`}>
        <PlatzierungsUebersicht
          ergebnisse={ergebnisse.filter((e) => e.athlet_id === athletId)}
          saison={filter.saison}
        />
      </Karte>

      {eigene.length === 0 ? (
        <Karte>
          <p className="text-sm text-gray-500">Keine Wettkämpfe in diesem Zeitraum.</p>
        </Karte>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            <Kachel label="Rennen" wert={k.rennen} hinweis={k.starts > k.rennen ? `${k.starts} Starts` : undefined} />
            <Kachel label="Trefferquote" wert={k.treffer} einheit=" %" gruppe={g.treffer} />
            <Kachel label="Liegend" wert={k.trefferLiegend} einheit=" %" gruppe={g.trefferLiegend} />
            <Kachel label="Stehend" wert={k.trefferStehend} einheit=" %" gruppe={g.trefferStehend} />
            <Kachel label="Null-Fehler-Einlagen" wert={k.nullerQuote} einheit=" %" gruppe={g.nullerQuote} />
            <Kachel
              label="Ø Lauf-Rückstand"
              wert={k.laufRueckstand}
              einheit=" %"
              gruppe={g.laufRueckstand}
              hoeherBesser={false}
            />
            <Kachel label="Ø Rückstand" wert={k.rueckstand} einheit=" %" gruppe={g.rueckstand} hoeherBesser={false} />
            <Kachel
              label="Ø Platz relativ"
              wert={k.platzRelativ}
              einheit=" %"
              gruppe={g.platzRelativ}
              hoeherBesser={false}
              hinweis={k.bestPlatz != null ? `Bester Platz: ${k.bestPlatz}` : undefined}
            />
            <Kachel
              label="Ø Laufrang relativ"
              wert={k.laufrangRelativ}
              einheit=" %"
              gruppe={g.laufrangRelativ}
              hoeherBesser={false}
            />
            {k.punkte != null && <Kachel label="DP-Punkte" wert={k.punkte} />}
            {k.schiesszeit != null && (
              <Kachel
                label="Ø Schießzeit"
                wert={k.schiesszeit}
                einheit=" s"
                gruppe={g.schiesszeit}
                hoeherBesser={false}
              />
            )}
          </div>
          <p className="text-xs text-gray-500">
            Vergleich mit allen Ergebnissen der Gruppe im gleichen Zeitraum. „Relativ“ = Platz ÷ Teilnehmer der
            Altersklasse – kleiner ist besser.
          </p>

          <Karte titel="Trefferquote je Rennen (%)">
            <Verlauf punkte={trefferVerlauf} einheit=" %" referenz={g.treffer} yMax={100} />
          </Karte>
          <Karte titel="Lauf-Rückstand je Rennen (%)">
            <p className="mb-1 text-xs text-gray-500">
              Abstand zur besten Laufzeit der Altersklasse – niedriger ist besser.
            </p>
            <Verlauf punkte={laufVerlauf} einheit=" %" referenz={g.laufRueckstand} />
          </Karte>

          <Karte titel="Rennen">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-xs uppercase text-gray-500">
                  <tr>
                    <th className="py-1 pr-3">Datum</th>
                    <th className="py-1 pr-3">Wettkampf</th>
                    <th className="py-1 pr-3">Platz</th>
                    <th className="py-1 pr-3">Schießen</th>
                    <th className="py-1 pr-3">Treffer</th>
                    <th className="py-1 pr-3">Laufrang</th>
                    <th className="py-1 pr-3">Lauf-Rückst.</th>
                    <th className="py-1">Rückstand</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {[...eigene].reverse().map((e) => (
                    <tr key={e.id}>
                      <td className="py-1.5 pr-3 whitespace-nowrap">{datum(e.wettkampf.datum)}</td>
                      <td className="py-1.5 pr-3">
                        <Link to={`/wettkaempfe/${e.wettkampf_id}`} className="font-bold hover:underline">
                          {e.wettkampf.art}
                        </Link>{' '}
                        <span className="text-gray-500">
                          {e.wettkampf.ort ?? e.wettkampf.name}
                          {e.wettkampf.kategorie === 'Testwettkampf' && ' · Test'}
                        </span>
                      </td>
                      <td className="py-1.5 pr-3">
                        {e.status === 'Ziel' ? `${e.platz ?? '–'}${e.teilnehmer ? `/${e.teilnehmer}` : ''}` : e.status}
                      </td>
                      <td className="py-1.5 pr-3 whitespace-nowrap">{e.fehler ? e.fehler.join(' ') : '–'}</td>
                      <td className="py-1.5 pr-3">{zahl(trefferquoteRennen(e), ' %')}</td>
                      <td className="py-1.5 pr-3">{e.laufrang ?? '–'}</td>
                      <td className="py-1.5 pr-3 whitespace-nowrap">{zahl(e.lauf_rueckstand_prozent, ' %')}</td>
                      <td className="py-1.5 whitespace-nowrap">
                        {e.rueckstand_s != null ? zeitText(e.rueckstand_s, true) : '–'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Karte>
        </>
      )}
    </div>
  )
}
