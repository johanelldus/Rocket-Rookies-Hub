import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import type { PresseOrdner } from '../../lib/typen'
import { pmErkennen } from '../../lib/presse/erkennung'
import { ordnerBaum, ordnerFlach } from '../../lib/presse/ordner'
import { eingabe, Feld, Fehler, Karte, knopfPrimaer, knopfSekundaer } from '../../components/Formular'
import { PmText, PresseNav } from './PresseBausteine'

type Entwurf = {
  dateiname: string
  uebernehmen: boolean
  titel: string
  datum: string
  ort: string
  autor: string
  text: string
  ordner_id: string
  hinweise: string[]
  bearbeiten: boolean // Text als Textfeld statt Vorschau
}

/**
 * Import alter Pressemitteilungen aus PDF (mehrere auf einmal).
 * Der Text wird im Browser ausgelesen und als lesbarer Text gespeichert –
 * die PDF selbst wird nicht hochgeladen.
 */
export function PmImport() {
  const navigate = useNavigate()
  const [ordner, setOrdner] = useState<PresseOrdner[]>([])
  const [titelVorhanden, setTitelVorhanden] = useState<Set<string>>(new Set())
  const [entwuerfe, setEntwuerfe] = useState<Entwurf[]>([])
  const [ordnerFuerAlle, setOrdnerFuerAlle] = useState('')
  const [liest, setLiest] = useState(false)
  const [speichert, setSpeichert] = useState(false)
  const [fehler, setFehler] = useState<string | null>(null)

  useEffect(() => {
    supabase
      .from('presse_ordner')
      .select('*')
      .then(({ data }) => setOrdner((data as PresseOrdner[]) ?? []))
    supabase
      .from('pressemitteilung')
      .select('titel')
      .then(({ data }) => setTitelVorhanden(new Set((data ?? []).map((d) => normal(d.titel)))))
  }, [])

  async function dateienGewaehlt(dateien: File[]) {
    if (!dateien.length) return
    setFehler(null)
    setLiest(true)
    let pdfStueckeLesen: typeof import('../../lib/presse/pdfStuecke').pdfStueckeLesen
    try {
      pdfStueckeLesen = (await import('../../lib/presse/pdfStuecke')).pdfStueckeLesen
    } catch (err) {
      setLiest(false)
      return setFehler(`PDF-Leser konnte nicht geladen werden: ${(err as Error).message}`)
    }
    const neu: Entwurf[] = []
    for (const datei of dateien) {
      try {
        const e = pmErkennen(await pdfStueckeLesen(datei), datei.name)
        const doppelt = titelVorhanden.has(normal(e.titel))
        const istErgebnisliste = e.hinweise.some((h) => h.startsWith('Sieht aus wie eine Ergebnisliste'))
        neu.push({
          dateiname: datei.name,
          uebernehmen: !doppelt && !istErgebnisliste,
          titel: e.titel,
          datum: e.datum ?? '',
          ort: e.ort ?? '',
          autor: e.autor ?? '',
          text: e.text,
          ordner_id: ordnerFuerAlle,
          hinweise: doppelt ? ['Eine Pressemitteilung mit diesem Titel gibt es schon.', ...e.hinweise] : e.hinweise,
          bearbeiten: false,
        })
      } catch (err) {
        neu.push({
          dateiname: datei.name,
          uebernehmen: false,
          titel: datei.name,
          datum: '',
          ort: '',
          autor: '',
          text: '',
          ordner_id: ordnerFuerAlle,
          hinweise: [`Konnte nicht gelesen werden: ${(err as Error).message}`],
          bearbeiten: false,
        })
      }
    }
    setEntwuerfe((alt) => [...alt, ...neu])
    setLiest(false)
  }

  const aendern = (i: number, werte: Partial<Entwurf>) =>
    setEntwuerfe((l) => l.map((e, j) => (j === i ? { ...e, ...werte } : e)))

  function ordnerFuerAlleSetzen(id: string) {
    setOrdnerFuerAlle(id)
    setEntwuerfe((l) => l.map((e) => ({ ...e, ordner_id: id })))
  }

  async function speichern() {
    const gewaehlt = entwuerfe.filter((e) => e.uebernehmen)
    if (!gewaehlt.length) return setFehler('Keine Pressemitteilung zum Übernehmen ausgewählt.')
    if (gewaehlt.some((e) => !e.titel.trim())) return setFehler('Jede Pressemitteilung braucht einen Titel.')
    setSpeichert(true)
    setFehler(null)
    const { error } = await supabase.from('pressemitteilung').insert(
      gewaehlt.map((e) => ({
        titel: e.titel.trim(),
        status: 'veröffentlicht',
        veroeffentlicht_am: e.datum || null,
        ort: e.ort.trim() || null,
        autor: e.autor.trim() || null,
        text: e.text.trim() || null,
        ordner_id: e.ordner_id || null,
        quelle: `PDF: ${e.dateiname}`,
      })),
    )
    setSpeichert(false)
    if (error) return setFehler(error.message)
    navigate('/presse/archiv')
  }

  const flach = ordnerFlach(ordnerBaum(ordner))
  const ordnerAuswahl = (wert: string, onChange: (id: string) => void) => (
    <select value={wert} onChange={(e) => onChange(e.target.value)} className={eingabe}>
      <option value="">– ohne Ordner –</option>
      {flach.map((o) => (
        <option key={o.id} value={o.id}>
          {'  '.repeat(o.tiefe)}
          {o.name}
        </option>
      ))}
    </select>
  )

  return (
    <div className="space-y-4">
      <PresseNav />
      <h1 className="text-3xl">Pressemitteilungen importieren</h1>
      <Karte>
        <p className="mb-3 text-sm text-gray-600">
          Eine oder mehrere PDFs wählen. Titel, Datum, Absätze und Zwischenüberschriften werden automatisch erkannt –
          bitte kurz prüfen. Gespeichert wird nur der Text, nicht die PDF.
        </p>
        <div className="flex flex-wrap items-end gap-3">
          <input
            type="file"
            accept="application/pdf,.pdf"
            multiple
            onChange={(e) => {
              // Erst die Dateien kopieren – das Zurücksetzen leert die Liste des Browsers
              const dateien = Array.from(e.target.files ?? [])
              e.target.value = '' // gleiche Datei erneut wählbar
              dateienGewaehlt(dateien)
            }}
            className="text-sm"
          />
          <div className="min-w-60">
            <Feld label="Ordner für alle">{ordnerAuswahl(ordnerFuerAlle, ordnerFuerAlleSetzen)}</Feld>
          </div>
        </div>
        {liest && <p className="mt-2 text-sm text-gray-500">Lese PDFs …</p>}
      </Karte>

      <Fehler text={fehler} />

      {entwuerfe.map((e, i) => (
        <Karte key={`${e.dateiname}-${i}`}>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <label className="flex items-center gap-2 text-sm font-bold">
              <input
                type="checkbox"
                checked={e.uebernehmen}
                onChange={(x) => aendern(i, { uebernehmen: x.target.checked })}
              />
              Übernehmen
            </label>
            <span className="text-xs text-gray-400">{e.dateiname}</span>
          </div>
          {e.hinweise.length > 0 && (
            <ul className="mb-3 space-y-1 rounded bg-amber-50 p-2 text-sm text-amber-800">
              {e.hinweise.map((h) => (
                <li key={h}>⚠ {h}</li>
              ))}
            </ul>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <Feld label="Titel" breit>
              <input value={e.titel} onChange={(x) => aendern(i, { titel: x.target.value })} className={eingabe} />
            </Feld>
            <Feld label="Veröffentlicht am">
              <input
                type="date"
                value={e.datum}
                onChange={(x) => aendern(i, { datum: x.target.value })}
                className={eingabe}
              />
            </Feld>
            <Feld label="Ordner">{ordnerAuswahl(e.ordner_id, (id) => aendern(i, { ordner_id: id }))}</Feld>
            <Feld label="Ort">
              <input value={e.ort} onChange={(x) => aendern(i, { ort: x.target.value })} className={eingabe} />
            </Feld>
            <Feld label="Autor/in">
              <input value={e.autor} onChange={(x) => aendern(i, { autor: x.target.value })} className={eingabe} />
            </Feld>
          </div>
          <div className="mt-4">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-sm font-medium text-gray-700">Text</span>
              <button
                type="button"
                onClick={() => aendern(i, { bearbeiten: !e.bearbeiten })}
                className="text-sm font-bold text-tuerkis-dunkel"
              >
                {e.bearbeiten ? 'Vorschau' : 'Text bearbeiten'}
              </button>
            </div>
            {e.bearbeiten ? (
              <textarea
                value={e.text}
                onChange={(x) => aendern(i, { text: x.target.value })}
                rows={16}
                className={eingabe}
              />
            ) : (
              <div className="max-h-96 overflow-y-auto rounded border border-gray-200 p-3">
                <PmText text={e.text} />
              </div>
            )}
          </div>
        </Karte>
      ))}

      {entwuerfe.length > 0 && (
        <div className="flex flex-wrap gap-2">
          <button onClick={speichern} disabled={speichert} className={knopfPrimaer}>
            {speichert ? 'Speichert …' : `${entwuerfe.filter((e) => e.uebernehmen).length} ins Archiv übernehmen`}
          </button>
          <button onClick={() => setEntwuerfe([])} className={knopfSekundaer}>
            Verwerfen
          </button>
        </div>
      )}
    </div>
  )
}

/** Titelvergleich ohne Groß-/Kleinschreibung und Leerzeichen-Unterschiede */
function normal(titel: string) {
  return titel.toLowerCase().replace(/\s+/g, ' ').trim()
}
