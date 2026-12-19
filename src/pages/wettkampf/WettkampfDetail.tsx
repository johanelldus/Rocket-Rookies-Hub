import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { istSommer, type Wettkampf, type WettkampfErgebnis } from '../../lib/typen'
import { datum, zeitText } from '../../lib/format'
import { Fehler, Karte, knopfSekundaer } from '../../components/Formular'
import { laufRueckstandProzent, rueckstandProzent, zahl } from '../../lib/wettkampf/auswertung'
import { testWertungBerechnen, type AthletZumAbgleich } from '../../lib/wettkampf/parser'

type ErgebnisMitAthlet = WettkampfErgebnis & { athlet: { vorname: string; nachname: string } | null }

const nameVon = (e: ErgebnisMitAthlet) => (e.athlet ? `${e.athlet.vorname} ${e.athlet.nachname}` : '?')

/** Mittelwert, auf eine Nachkommastelle gerundet */
function mittel(werte: number[]) {
  return werte.length === 0 ? null : Math.round((werte.reduce((s, w) => s + w, 0) / werte.length) * 10) / 10
}

/**
 * Balkenliste „Rückstand in %“ – ein Balken je Athlet/in (eine Farbe, Wert direkt dahinter).
 * `max` gemeinsam für beide Listen, damit Gesamt und Lauf vergleichbar sind.
 */
function RueckstandBalken({
  titel,
  erklaerung,
  zeilen,
  max,
}: {
  titel: string
  erklaerung: string
  zeilen: { id: string; name: string; klasse: string | null; prozent: number | null; sekunden: number | null }[]
  max: number
}) {
  return (
    <div>
      <h3 className="text-base">{titel}</h3>
      <p className="mb-2 text-xs text-gray-500">{erklaerung}</p>
      <ul className="space-y-1.5">
        {zeilen.map((z) => (
          <li key={z.id} className="grid grid-cols-[minmax(7rem,10rem)_1fr] items-center gap-2 text-sm">
            <span className="truncate" title={z.name}>
              {z.name}
              {z.klasse && <span className="text-xs text-gray-400"> {z.klasse}</span>}
            </span>
            {z.prozent == null ? (
              <span className="text-xs text-gray-400">keine Daten</span>
            ) : (
              <span className="flex items-center gap-2">
                <span
                  className="h-3 rounded-r bg-lila"
                  style={{ width: `${max > 0 ? Math.max((z.prozent / max) * 70, z.prozent > 0 ? 1 : 0) : 0}%` }}
                />
                <span className="whitespace-nowrap text-xs tabular-nums">
                  {z.prozent === 0 ? (
                    <strong className="text-tuerkis-dunkel">Platz 1</strong>
                  ) : (
                    <>
                      <strong>+{zahl(z.prozent, ' %')}</strong>
                      {z.sekunden != null && <span className="text-gray-500"> ({zeitText(z.sekunden, true)})</span>}
                    </>
                  )}
                </span>
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Ein Wettkampf mit den Ergebnissen der eigenen Athlet/innen */
export function WettkampfDetail() {
  const { id } = useParams()
  const [wk, setWk] = useState<Wettkampf | null>(null)
  const [ergebnisse, setErgebnisse] = useState<ErgebnisMitAthlet[]>([])
  const [fehler, setFehler] = useState<string | null>(null)
  const [meldung, setMeldung] = useState<string | null>(null)
  const [neuLaden, setNeuLaden] = useState(0)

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
  }, [id, neuLaden])

  /**
   * Testwettkampf: Platz, Teilnehmer und Rückstände je AK + Geschlecht aus den
   * gespeicherten Ergebnissen neu berechnen (z. B. nach Eintragen des Geschlechts).
   */
  async function neuBerechnen() {
    setMeldung(null)
    const { data, error } = await supabase.from('athlet').select('id, vorname, nachname, geburtsdatum, geschlecht')
    if (error) return setFehler(error.message)
    const zeilen = ergebnisse.map((e) => ({ athlet_id: e.athlet_id, werte: { ...e } }))
    const ohneGeschlecht = testWertungBerechnen(zeilen, (data as AthletZumAbgleich[]) ?? [])
    for (const z of zeilen) {
      const w = z.werte
      const { error: e2 } = await supabase
        .from('wettkampf_ergebnis')
        .update({
          altersklasse: w.altersklasse,
          platz: w.platz,
          teilnehmer: w.teilnehmer,
          laufrang: w.laufrang,
          siegerzeit_s: w.siegerzeit_s,
          beste_laufzeit_s: w.beste_laufzeit_s,
          rueckstand_s: w.rueckstand_s,
          rueckstand_prozent: w.rueckstand_prozent,
          lauf_rueckstand_s: w.lauf_rueckstand_s,
          lauf_rueckstand_prozent: w.lauf_rueckstand_prozent,
        })
        .eq('id', w.id)
      if (e2) return setFehler(e2.message)
    }
    setMeldung(
      ohneGeschlecht.length
        ? `Neu berechnet. Geschlecht fehlt noch bei: ${ohneGeschlecht.join(', ')} (ohne w/m-Trennung gewertet).`
        : 'Platz, Teilnehmer und Rückstände je AK + Geschlecht neu berechnet.',
    )
    setNeuLaden((n) => n + 1)
  }

  if (fehler) return <Fehler text={fehler} />
  if (!wk) return <p className="text-gray-500">Lädt …</p>

  const auflage = wk.auflage ?? ''

  // ---------- Auswertung dieses Rennens: Rückstand auf Platz 1 der Altersklasse ----------
  const imZiel = ergebnisse.filter((e) => e.status === 'Ziel')
  const gesamtZeilen = imZiel
    .map((e) => ({
      id: e.id,
      name: nameVon(e),
      klasse: e.altersklasse,
      prozent: rueckstandProzent(e),
      sekunden: e.rueckstand_s ?? (e.gesamtzeit_s != null && e.siegerzeit_s ? e.gesamtzeit_s - e.siegerzeit_s : null),
    }))
    .sort((a, b) => (a.prozent ?? 999) - (b.prozent ?? 999))
  const laufZeilen = imZiel
    .map((e) => {
      const lauf = e.netto_laufzeit_s ?? e.laufzeit_s
      return {
        id: e.id,
        name: nameVon(e),
        klasse: e.altersklasse,
        prozent: laufRueckstandProzent(e),
        sekunden: e.lauf_rueckstand_s ?? (lauf != null && e.beste_laufzeit_s ? lauf - e.beste_laufzeit_s : null),
      }
    })
    .sort((a, b) => (a.prozent ?? 999) - (b.prozent ?? 999))
  const gesamtWerte = gesamtZeilen.flatMap((z) => (z.prozent == null ? [] : [z.prozent]))
  const laufWerte = laufZeilen.flatMap((z) => (z.prozent == null ? [] : [z.prozent]))
  const maxProzent = Math.max(0, ...gesamtWerte, ...laufWerte)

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
          <div className="flex flex-wrap gap-2">
            {wk.kategorie === 'Testwettkampf' && ergebnisse.length > 0 && (
              <button
                type="button"
                onClick={neuBerechnen}
                className={knopfSekundaer}
                title="Platz und Rückstände je AK + Geschlecht aus den gespeicherten Ergebnissen berechnen"
              >
                Je AK neu berechnen
              </button>
            )}
            <Link to={`/wettkaempfe/${wk.id}/bearbeiten`} className={knopfSekundaer}>
              Bearbeiten
            </Link>
          </div>
        </div>
      </Karte>

      {gesamtWerte.length + laufWerte.length > 0 && (
        <Karte titel="Rückstand auf Platz 1">
          <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-lg bg-gray-50 p-3">
              <p className="text-xs font-bold uppercase tracking-wide text-gray-500">Ø Gesamtzeit</p>
              <p className="text-2xl font-bold">{gesamtWerte.length ? `+${zahl(mittel(gesamtWerte), ' %')}` : '–'}</p>
            </div>
            <div className="rounded-lg bg-gray-50 p-3">
              <p className="text-xs font-bold uppercase tracking-wide text-gray-500">Beste Gesamtzeit</p>
              <p className="text-2xl font-bold">
                {gesamtWerte.length ? `+${zahl(Math.min(...gesamtWerte), ' %')}` : '–'}
              </p>
            </div>
            <div className="rounded-lg bg-gray-50 p-3">
              <p className="text-xs font-bold uppercase tracking-wide text-gray-500">Ø Laufzeit</p>
              <p className="text-2xl font-bold">{laufWerte.length ? `+${zahl(mittel(laufWerte), ' %')}` : '–'}</p>
            </div>
            <div className="rounded-lg bg-gray-50 p-3">
              <p className="text-xs font-bold uppercase tracking-wide text-gray-500">Beste Laufzeit</p>
              <p className="text-2xl font-bold">{laufWerte.length ? `+${zahl(Math.min(...laufWerte), ' %')}` : '–'}</p>
            </div>
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            <RueckstandBalken
              titel="Gesamtzeit"
              erklaerung="Abstand zur Siegerzeit der eigenen Altersklasse (inkl. Schießen/Strafzeit)."
              zeilen={gesamtZeilen}
              max={maxProzent}
            />
            <RueckstandBalken
              titel="Laufzeit"
              erklaerung="Abstand zur besten Laufzeit der Altersklasse (netto, falls vorhanden) – reine Laufleistung."
              zeilen={laufZeilen}
              max={maxProzent}
            />
          </div>
          <p className="mt-3 text-xs text-gray-500">
            Ist der Gesamt-Rückstand deutlich größer als der Lauf-Rückstand, kostet das Schießen Zeit – und umgekehrt.
          </p>
        </Karte>
      )}

      {meldung && <p className="rounded bg-tuerkis/15 p-3 text-sm text-tuerkis-dunkel">{meldung}</p>}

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
                  <th className="py-1 pr-3">Lauf-Rückst.</th>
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
                    <td className="py-1.5 pr-3 whitespace-nowrap">{zahl(laufRueckstandProzent(e), ' %')}</td>
                    <td className="py-1.5 pr-3">{e.laufrang ?? '–'}</td>
                    <td className="py-1.5 pr-3">{zeitText(e.gesamtzeit_s)}</td>
                    <td className="py-1.5 whitespace-nowrap">
                      {e.rueckstand_s != null
                        ? `${zeitText(e.rueckstand_s, true)} (${zahl(rueckstandProzent(e), ' %')})`
                        : zahl(rueckstandProzent(e), ' %')}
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
