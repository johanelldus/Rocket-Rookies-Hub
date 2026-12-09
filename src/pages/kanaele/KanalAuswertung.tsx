import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import type { KanalMonat } from '../../lib/typen'
import { heuteIso } from '../../lib/leistungen'
import { aktuelleSaison } from '../../lib/saison'
import {
  KANAELE,
  kanalNach,
  monateZwischen,
  monatKurz,
  monatName,
  monatPlus,
  monatsLink,
  monatVon,
  prozentText,
  veraenderung,
  wertText,
  saisonWert,
  staendeBerechnen,
  zahlWert,
} from '../../lib/kanaele'
import { eingabe, Fehler, Karte, knopfPrimaer } from '../../components/Formular'
import { Verlauf } from '../../components/Verlauf'

/** Kachel für eine Kennzahl; optional mit Veränderung zum Vormonat (Pfeil + Text, nicht nur Farbe) */
function InsightKachel({
  label,
  wert,
  text,
  unter,
  veraenderung: p,
}: {
  label: string
  wert: string
  text?: boolean
  unter?: string
  veraenderung?: number | null
}) {
  return (
    <div className="rounded-lg bg-white p-3 shadow-sm">
      <p className="text-xs font-bold uppercase tracking-wide text-gray-500">{label}</p>
      <p className={`font-bold ${text ? 'break-words text-base' : 'text-2xl'}`}>{wert}</p>
      {unter && <p className="text-xs text-gray-400">{unter}</p>}
      {p != null && (
        <p className="text-xs text-gray-500">
          <span className={`font-bold ${p >= 0 ? 'text-tuerkis-dunkel' : 'text-gray-700'}`}>
            {p >= 0 ? '▲' : '▼'} {prozentText(p)}
          </span>{' '}
          zum Vormonat
        </p>
      )}
    </div>
  )
}

/** Social & Web: Monatsauswertung je Kanal (Instagram, Website …) */
export function KanalAuswertung() {
  const heute = heuteIso()
  const [suche, setSuche] = useSearchParams()
  const kanal = kanalNach(suche.get('kanal'))
  const [saisonJahr, setSaisonJahr] = useState(Number(aktuelleSaison(heute).start.slice(0, 4)))
  const [eintraege, setEintraege] = useState<KanalMonat[]>([])
  const [laedt, setLaedt] = useState(true)
  const [fehler, setFehler] = useState<string | null>(null)

  const zahlKennzahlen = kanal.kennzahlen.filter((k) => k.art !== 'text')
  const [diagramm, setDiagramm] = useState(zahlKennzahlen[0].schluessel)

  useEffect(() => {
    setLaedt(true)
    supabase
      .from('kanal_monat')
      .select('*')
      .eq('kanal', kanal.name)
      .order('monat')
      .then(({ data, error }) => {
        if (error) setFehler(error.message)
        setEintraege((data as KanalMonat[]) ?? [])
        setLaedt(false)
      })
  }, [kanal.name])

  // Beim Kanalwechsel die erste Kennzahl im Diagramm zeigen
  useEffect(() => setDiagramm(kanalNach(kanal.name).kennzahlen[0].schluessel), [kanal.name])

  const saison = aktuelleSaison(`${saisonJahr}-05-01`)
  const diesenMonat = monatVon(heute)
  const vormonat = monatPlus(diesenMonat, -1)
  // Stände aus Zuwachs ergänzen (z. B. Followerstand aus „Neue Follower“)
  const { eintraege: ergaenzt, berechnet } = staendeBerechnen(kanal, eintraege)
  const nachMonat = new Map(ergaenzt.map((e) => [e.monat, e]))
  const istBerechnet = (monat: string, schluessel: string) => berechnet.has(`${monat}|${schluessel}`)

  // Monate der Saison bis heute, neuester oben
  const monate = monateZwischen(saison.start, saison.ende < heute ? saison.ende : heute).reverse()

  // Insights: nur abgeschlossene Monate der Saison (der laufende Monat zählt noch nicht)
  const abgeschlossen = monateZwischen(saison.start, saison.ende < diesenMonat ? saison.ende : vormonat)
  const saisonEintraege = abgeschlossen.map((m) => nachMonat.get(m)).filter((e): e is KanalMonat => !!e)
  // Abgeschlossener Monat = letzter Monat davon, verglichen mit dem Monat davor
  const letzterMonat = abgeschlossen[abgeschlossen.length - 1]
  const letzter = letzterMonat ? nachMonat.get(letzterMonat) : undefined
  const davor = letzterMonat ? nachMonat.get(monatPlus(letzterMonat, -1)) : undefined

  // Diagramm: Verlauf der gewählten Kennzahl über die Saison
  const diagrammKennzahl = zahlKennzahlen.find((k) => k.schluessel === diagramm) ?? zahlKennzahlen[0]
  const punkte = [...monate]
    .reverse()
    .map((m) => ({ m, wert: zahlWert(nachMonat.get(m), diagrammKennzahl) }))
    .filter((p): p is { m: string; wert: number } => p.wert != null)
    .map((p) => ({ kurz: monatKurz(p.m), titel: monatName(p.m), wert: p.wert }))

  return (
    <div className="space-y-6">
      <div>
        <p className="kicker">Social &amp; Web</p>
        <h1 className="text-3xl">Monatsauswertung</h1>
        <div className="mt-2 flex gap-1 overflow-x-auto border-b border-gray-200">
          {KANAELE.map((k) => (
            <button
              key={k.name}
              type="button"
              onClick={() => setSuche({ kanal: k.name })}
              className={`whitespace-nowrap border-b-4 px-3 py-2 text-sm font-semibold uppercase tracking-wide ${
                k.name === kanal.name
                  ? 'border-tuerkis text-lila'
                  : 'border-transparent text-gray-500 hover:text-gray-900'
              }`}
            >
              {k.name}
            </button>
          ))}
        </div>
      </div>

      <Fehler text={fehler} />

      {/* Erinnerung: Vormonat fehlt noch */}
      {!laedt && !nachMonat.has(vormonat) && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border-l-4 border-l-amber-400 bg-white p-4 shadow-sm">
          <p className="text-sm">
            Die Auswertung <strong>{monatName(vormonat)}</strong> für {kanal.name} fehlt noch.
          </p>
          <Link to={monatsLink(kanal.name, vormonat)} className={knopfPrimaer}>
            Jetzt eintragen
          </Link>
        </div>
      )}

      {/* Saison wählen */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setSaisonJahr((j) => j - 1)}
          className="rounded px-2 py-1 hover:bg-gray-200"
        >
          ‹
        </button>
        <span className="font-bold">Saison {saison.name}</span>
        <button
          type="button"
          onClick={() => setSaisonJahr((j) => j + 1)}
          disabled={saison.ende >= heute}
          className="rounded px-2 py-1 hover:bg-gray-200 disabled:opacity-30"
        >
          ›
        </button>
      </div>

      {/* Insights: ganze Saison (abgeschlossene Monate) */}
      {abgeschlossen.length > 0 && (
        <div>
          <h2 className="text-xl">Saison {saison.name} gesamt</h2>
          <p className="mb-2 text-xs text-gray-500">
            {monatName(abgeschlossen[0])} bis {monatName(abgeschlossen[abgeschlossen.length - 1])} ·{' '}
            {saisonEintraege.length} von {abgeschlossen.length} Monaten eingetragen
            {saisonEintraege.length < abgeschlossen.length && (
              <span className="font-semibold text-red-700"> – Summen unvollständig</span>
            )}
          </p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {kanal.kennzahlen.map((k) => {
              const { wert, hinweis } = saisonWert(k, saisonEintraege)
              return (
                <InsightKachel
                  key={k.schluessel}
                  label={k.label}
                  wert={wertText(k, wert)}
                  text={k.art === 'text'}
                  unter={hinweis}
                />
              )
            })}
          </div>
        </div>
      )}

      {/* Insights: abgeschlossener Monat im Vergleich zum Monat davor */}
      {abgeschlossen.length > 0 && (
        <div>
          <h2 className="mb-2 text-xl">{monatName(letzterMonat)}</h2>
          {!letzter ? (
            <p className="text-sm text-gray-500">
              Noch nicht eingetragen –{' '}
              <Link to={monatsLink(kanal.name, letzterMonat)} className="underline">
                jetzt eintragen
              </Link>
            </p>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {kanal.kennzahlen.map((k) => {
                  const p = k.art === 'text' ? null : veraenderung(zahlWert(letzter, k), zahlWert(davor, k))
                  return (
                    <InsightKachel
                      key={k.schluessel}
                      label={k.label}
                      wert={wertText(k, letzter.werte[k.schluessel])}
                      text={k.art === 'text'}
                      unter={istBerechnet(letzter.monat, k.schluessel) ? 'berechnet' : undefined}
                      veraenderung={p}
                    />
                  )
                })}
              </div>
              {letzter.notizen && <p className="mt-2 whitespace-pre-line text-sm text-gray-600">{letzter.notizen}</p>}
            </>
          )}
        </div>
      )}

      {/* Verlauf */}
      <Karte
        titel="Verlauf"
        aktion={
          <select value={diagramm} onChange={(e) => setDiagramm(e.target.value)} className={`${eingabe} mt-0 w-auto`}>
            {zahlKennzahlen.map((k) => (
              <option key={k.schluessel} value={k.schluessel}>
                {k.label}
              </option>
            ))}
          </select>
        }
      >
        <Verlauf punkte={punkte} einheit={diagrammKennzahl.art === 'dauer' ? ' s' : ''} />
      </Karte>

      {/* Alle Monate der Saison */}
      <Karte titel="Monate">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left text-xs uppercase tracking-wide text-gray-500">
                <th className="py-2 pr-3">Monat</th>
                {kanal.kennzahlen.map((k) => (
                  <th key={k.schluessel} className={`py-2 pr-3 ${k.art === 'text' ? '' : 'text-right'}`}>
                    {k.label}
                  </th>
                ))}
                <th />
              </tr>
            </thead>
            <tbody>
              {monate.map((m) => {
                const e = nachMonat.get(m)
                return (
                  <tr key={m} className="border-b border-gray-100">
                    <td className="whitespace-nowrap py-2 pr-3 font-semibold">{monatName(m)}</td>
                    {e ? (
                      kanal.kennzahlen.map((k) => (
                        <td
                          key={k.schluessel}
                          className={`py-2 pr-3 ${k.art === 'text' ? 'max-w-48 truncate' : 'text-right tabular-nums'} ${
                            istBerechnet(m, k.schluessel) ? 'italic text-gray-500' : ''
                          }`}
                          title={istBerechnet(m, k.schluessel) ? 'berechnet' : undefined}
                        >
                          {wertText(k, e.werte[k.schluessel])}
                        </td>
                      ))
                    ) : (
                      <td colSpan={kanal.kennzahlen.length} className="py-2 pr-3 text-gray-500">
                        {m === diesenMonat ? 'läuft noch' : <span className="font-semibold text-red-700">fehlt</span>}
                      </td>
                    )}
                    <td className="whitespace-nowrap py-2 text-right">
                      <Link to={monatsLink(kanal.name, m)} className="text-gray-500 hover:text-gray-900">
                        {e ? 'Bearbeiten' : 'Eintragen'} →
                      </Link>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-gray-500">Zahlen aus: {kanal.quelle}</p>
      </Karte>
    </div>
  )
}
