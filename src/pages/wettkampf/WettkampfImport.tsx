import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { csvErkennen, pdfErkennen, type AthletZumAbgleich, type Erkennung } from '../../lib/wettkampf/parser'
import { zeitText } from '../../lib/format'
import { Fehler, Karte, knopfPrimaer, knopfSekundaer } from '../../components/Formular'
import { LEERE_META, metaZuDb, WettkampfMetaFelder, type MetaWerte } from './WettkampfMeta'

/**
 * Import einer Ergebnisliste:
 * 1. Datei wählen (PDF Deutschlandpokal / Test-App oder CSV Test-App)
 * 2. Vorschau prüfen, Zuordnung korrigieren
 * 3. Übernehmen → Wettkampf + Ergebnisse der eigenen Athlet/innen werden gespeichert
 * Die Datei selbst wird NICHT gespeichert (enthält Daten fremder Personen).
 */
export function WettkampfImport() {
  const navigate = useNavigate()
  const [athleten, setAthleten] = useState<AthletZumAbgleich[]>([])
  const [erkennung, setErkennung] = useState<Erkennung | null>(null)
  const [meta, setMeta] = useState<MetaWerte>(LEERE_META)
  // Pro Zeile: gewählte Athlet-ID ('' = nicht übernehmen)
  const [zuordnung, setZuordnung] = useState<string[]>([])
  const [liest, setLiest] = useState(false)
  const [speichert, setSpeichert] = useState(false)
  const [fehler, setFehler] = useState<string | null>(null)

  useEffect(() => {
    supabase
      .from('athlet')
      .select('id, vorname, nachname, geburtsdatum')
      .order('nachname')
      .then(({ data }) => setAthleten((data as AthletZumAbgleich[]) ?? []))
  }, [])

  async function dateiGewaehlt(datei: File | undefined) {
    if (!datei) return
    setFehler(null)
    setErkennung(null)
    setLiest(true)
    try {
      let e: Erkennung
      if (datei.name.toLowerCase().endsWith('.csv')) {
        e = csvErkennen(await datei.text(), datei.name, athleten)
      } else {
        const { pdfZeilenLesen } = await import('../../lib/wettkampf/pdfText')
        e = pdfErkennen(await pdfZeilenLesen(datei), datei.name, athleten)
      }
      setErkennung(e)
      setZuordnung(e.zeilen.map((z) => z.athlet_id ?? ''))
      setMeta({
        datum: e.meta.datum,
        name: e.meta.name,
        ort: e.meta.ort ?? '',
        art: e.meta.art,
        untergrund: e.meta.untergrund,
        kategorie: e.meta.kategorie,
        auflage: e.meta.auflage ?? '',
        strafrunde_s: '',
        notizen: '',
      })
    } catch (err) {
      setFehler((err as Error).message)
    }
    setLiest(false)
  }

  async function uebernehmen() {
    if (!erkennung) return
    setFehler(null)
    setSpeichert(true)
    try {
      const gewaehlt = erkennung.zeilen
        .map((z, i) => ({ ...z.werte, athlet_id: zuordnung[i] }))
        .filter((z) => z.athlet_id)
      const ids = gewaehlt.map((z) => z.athlet_id)
      if (new Set(ids).size !== ids.length) throw new Error('Eine Athlet/in ist mehreren Zeilen zugeordnet.')
      if (!gewaehlt.length) throw new Error('Keine Zeile zum Übernehmen ausgewählt.')
      const kopf = metaZuDb(meta)
      if (!kopf.datum || !kopf.name) throw new Error('Datum und Veranstaltung ausfüllen.')

      // Doppelten Import verhindern
      const { data: gleich } = await supabase
        .from('wettkampf')
        .select('id')
        .eq('datum', kopf.datum)
        .eq('art', kopf.art)
        .eq('name', kopf.name)
      if (gleich?.length && !confirm('Ein Wettkampf mit gleichem Datum, Namen und Art existiert schon. Trotzdem neu anlegen?'))
        throw new Error('Abgebrochen.')

      const { data: wk, error } = await supabase
        .from('wettkampf')
        .insert({ ...kopf, quelle: erkennung.meta.quelle })
        .select('id')
        .single()
      if (error) throw new Error(error.message)

      const { error: e2 } = await supabase
        .from('wettkampf_ergebnis')
        .insert(gewaehlt.map((z) => ({ ...z, wettkampf_id: wk.id })))
      if (e2) {
        await supabase.from('wettkampf').delete().eq('id', wk.id) // nichts Halbes stehen lassen
        throw new Error(e2.message)
      }
      navigate(`/wettkaempfe/${wk.id}`)
    } catch (err) {
      setFehler((err as Error).message)
      setSpeichert(false)
    }
  }

  const athletName = (id: string) => {
    const a = athleten.find((x) => x.id === id)
    return a ? `${a.vorname} ${a.nachname}` : ''
  }

  return (
    <div className="space-y-4">
      <div>
        <p className="kicker">Wettkämpfe</p>
        <h1 className="text-3xl">Ergebnis importieren</h1>
      </div>

      <Karte>
        <p className="text-sm text-gray-700">
          Endergebnis als <strong>PDF</strong> (Deutschlandpokal oder Test-App) oder <strong>CSV</strong> (Test-App).
          Die Datei wird nur im Browser gelesen und nicht gespeichert – übernommen werden nur eure Athlet/innen.
        </p>
        <input
          type="file"
          accept="application/pdf,.pdf,text/csv,.csv"
          disabled={liest || athleten.length === 0}
          onChange={(e) => dateiGewaehlt(e.target.files?.[0])}
          className="mt-3 text-sm"
        />
        {liest && <p className="mt-2 text-sm text-gray-500">Liest die Datei …</p>}
      </Karte>

      <Fehler text={fehler} />

      {erkennung && (
        <>
          <Karte titel={`Erkannt: ${erkennung.format}`}>
            {erkennung.hinweise.map((h) => (
              <p key={h} className="mb-2 rounded bg-amber-50 p-2 text-sm text-amber-800">
                {h}
              </p>
            ))}
            <WettkampfMetaFelder werte={meta} setze={setMeta} />
          </Karte>

          <Karte titel={`Ergebnisse (${zuordnung.filter(Boolean).length} werden übernommen)`}>
            {erkennung.zeilen.length === 0 ? (
              <p className="text-sm text-gray-500">Keine eigenen Athlet/innen in dieser Liste gefunden.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="text-xs uppercase text-gray-500">
                    <tr>
                      <th className="py-1 pr-3">In der Liste</th>
                      <th className="py-1 pr-3">Athlet/in</th>
                      <th className="py-1 pr-3">Klasse</th>
                      <th className="py-1 pr-3">Platz</th>
                      <th className="py-1 pr-3">Fehler</th>
                      <th className="py-1 pr-3">Laufzeit</th>
                      <th className="py-1 pr-3">Gesamt</th>
                      <th className="py-1">Rückstand</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {erkennung.zeilen.map((z, i) => (
                      <tr key={i} className={zuordnung[i] ? '' : 'text-gray-400'}>
                        <td className="py-1.5 pr-3">{z.name}</td>
                        <td className="py-1.5 pr-3">
                          <select
                            value={zuordnung[i]}
                            onChange={(e) => setZuordnung(zuordnung.map((v, j) => (j === i ? e.target.value : v)))}
                            className="rounded border border-gray-300 bg-white px-2 py-1"
                            title={athletName(zuordnung[i])}
                          >
                            <option value="">– nicht übernehmen –</option>
                            {athleten.map((a) => (
                              <option key={a.id} value={a.id}>
                                {a.vorname} {a.nachname}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-1.5 pr-3">{z.werte.altersklasse ?? '–'}</td>
                        <td className="py-1.5 pr-3">
                          {z.werte.status !== 'Ziel' ? z.werte.status : `${z.werte.platz}/${z.werte.teilnehmer}`}
                        </td>
                        <td className="py-1.5 pr-3">{z.werte.fehler?.join(' ') ?? '–'}</td>
                        <td className="py-1.5 pr-3">{zeitText(z.werte.laufzeit_s)}</td>
                        <td className="py-1.5 pr-3">{zeitText(z.werte.gesamtzeit_s)}</td>
                        <td className="py-1.5">
                          {z.werte.rueckstand_s ? zeitText(z.werte.rueckstand_s, true) : '–'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Karte>

          <div className="flex gap-2">
            <button onClick={uebernehmen} disabled={speichert} className={knopfPrimaer}>
              {speichert ? 'Speichert …' : 'Übernehmen'}
            </button>
            <button onClick={() => setErkennung(null)} className={knopfSekundaer}>
              Verwerfen
            </button>
          </div>
        </>
      )}
    </div>
  )
}
