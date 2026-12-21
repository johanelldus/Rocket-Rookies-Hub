import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { PM_STATUS, type Pressemitteilung, type PmStatus, type PresseOrdner } from '../../lib/typen'
import { dokumentZuText, textZuDokument, type PmKnoten } from '../../lib/presse/dokument'
import { heuteIso } from '../../lib/leistungen'
import { ordnerBaum, ordnerFlach } from '../../lib/presse/ordner'
import { eingabe, Feld, Fehler, Karte, knopfGefahr, knopfPrimaer, knopfSekundaer } from '../../components/Formular'
import { PmEditor } from './PresseBausteine'

type Werte = {
  titel: string
  status: PmStatus
  anlass: string
  verantwortlich: string
  geplant_am: string
  veroeffentlicht_am: string
  ort: string
  autor: string
  ordner_id: string
  schlagworte: string
  notizen: string
}

const LEER: Werte = {
  titel: '',
  status: 'Idee',
  anlass: '',
  verantwortlich: '',
  geplant_am: '',
  veroeffentlicht_am: '',
  ort: '',
  autor: '',
  ordner_id: '',
  schlagworte: '',
  notizen: '',
}

/** Neu: /presse/mitteilung/neu · Bearbeiten: /presse/mitteilung/:id/bearbeiten */
export function PmFormular() {
  const { id } = useParams()
  const navigate = useNavigate()
  const istNeu = !id
  const [w, setW] = useState<Werte>(LEER)
  // Formatierter Text; null = PM wird noch geladen
  const [dokument, setDokument] = useState<PmKnoten | null>(istNeu ? textZuDokument('') : null)
  const [ordner, setOrdner] = useState<PresseOrdner[]>([])
  const [fehler, setFehler] = useState<string | null>(null)

  useEffect(() => {
    supabase
      .from('presse_ordner')
      .select('*')
      .then(({ data }) => setOrdner((data as PresseOrdner[]) ?? []))
    if (istNeu) return
    supabase
      .from('pressemitteilung')
      .select('*')
      .eq('id', id)
      .single()
      .then(({ data, error }) => {
        if (error) return setFehler(error.message)
        const pm = data as Pressemitteilung
        setW({
          titel: pm.titel,
          status: pm.status,
          anlass: pm.anlass ?? '',
          verantwortlich: pm.verantwortlich ?? '',
          geplant_am: pm.geplant_am ?? '',
          veroeffentlicht_am: pm.veroeffentlicht_am ?? '',
          ort: pm.ort ?? '',
          autor: pm.autor ?? '',
          ordner_id: pm.ordner_id ?? '',
          schlagworte: pm.schlagworte ?? '',
          notizen: pm.notizen ?? '',
        })
        // Ältere und importierte PMs haben nur einfachen Text
        setDokument(pm.text_format ?? textZuDokument(pm.text))
      })
  }, [id, istNeu])

  const setze = (feld: keyof Werte) => (e: { target: { value: string } }) => setW({ ...w, [feld]: e.target.value })

  async function speichern(e: FormEvent) {
    e.preventDefault()
    setFehler(null)
    if (!dokument) return
    const leerZuNull = (s: string) => (s.trim() ? s.trim() : null)
    const werte = {
      titel: w.titel.trim(),
      status: w.status,
      anlass: leerZuNull(w.anlass),
      verantwortlich: leerZuNull(w.verantwortlich),
      geplant_am: w.geplant_am || null,
      // Veröffentlicht ohne Datum → heute
      veroeffentlicht_am: w.veroeffentlicht_am || (w.status === 'veröffentlicht' ? heuteIso() : null),
      ort: leerZuNull(w.ort),
      autor: leerZuNull(w.autor),
      text: leerZuNull(dokumentZuText(dokument)),
      text_format: dokument,
      ordner_id: w.ordner_id || null,
      schlagworte: leerZuNull(w.schlagworte),
      notizen: leerZuNull(w.notizen),
    }
    if (!werte.titel) return setFehler('Bitte einen Titel eingeben.')
    const { data, error } = istNeu
      ? await supabase
          .from('pressemitteilung')
          .insert({ ...werte, quelle: 'manuell' })
          .select('id')
          .single()
      : await supabase.from('pressemitteilung').update(werte).eq('id', id).select('id').single()
    if (error) return setFehler(error.message)
    navigate(`/presse/mitteilung/${data.id}`)
  }

  async function loeschen() {
    if (!confirm(`„${w.titel}“ endgültig löschen?`)) return
    const { error } = await supabase.from('pressemitteilung').delete().eq('id', id)
    if (error) return setFehler(error.message)
    navigate('/presse/archiv')
  }

  return (
    <form onSubmit={speichern} className="space-y-4">
      <h1 className="text-3xl">{istNeu ? 'Neue Pressemitteilung' : 'Pressemitteilung bearbeiten'}</h1>
      <Fehler text={fehler} />

      <Karte titel="Planung">
        <div className="grid gap-3 sm:grid-cols-2">
          <Feld label="Titel *" breit>
            <input value={w.titel} onChange={setze('titel')} className={eingabe} required />
          </Feld>
          <Feld label="Status">
            <select value={w.status} onChange={setze('status')} className={eingabe}>
              {PM_STATUS.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </Feld>
          <Feld label="Anlass (z. B. Wettkampf, Lehrgang)">
            <input value={w.anlass} onChange={setze('anlass')} className={eingabe} />
          </Feld>
          <Feld label="Geplant für">
            <input type="date" value={w.geplant_am} onChange={setze('geplant_am')} className={eingabe} />
          </Feld>
          <Feld label="Verantwortlich / Freigabe durch">
            <input value={w.verantwortlich} onChange={setze('verantwortlich')} className={eingabe} />
          </Feld>
        </div>
      </Karte>

      <Karte titel="Archiv">
        <div className="grid gap-3 sm:grid-cols-2">
          <Feld label="Veröffentlicht am">
            <input
              type="date"
              value={w.veroeffentlicht_am}
              onChange={setze('veroeffentlicht_am')}
              className={eingabe}
            />
          </Feld>
          <Feld label="Ordner">
            <select value={w.ordner_id} onChange={setze('ordner_id')} className={eingabe}>
              <option value="">– ohne Ordner –</option>
              {ordnerFlach(ordnerBaum(ordner)).map((o) => (
                <option key={o.id} value={o.id}>
                  {'  '.repeat(o.tiefe)}
                  {o.name}
                </option>
              ))}
            </select>
          </Feld>
          <Feld label="Ort">
            <input value={w.ort} onChange={setze('ort')} className={eingabe} />
          </Feld>
          <Feld label="Autor/in">
            <input value={w.autor} onChange={setze('autor')} className={eingabe} />
          </Feld>
          <Feld label="Schlagworte (mit Komma trennen)" breit>
            <input value={w.schlagworte} onChange={setze('schlagworte')} className={eingabe} />
          </Feld>
        </div>
      </Karte>

      <Karte titel="Text">
        <p className="mb-2 text-xs text-gray-500">
          Titel, Logos und der kleine Fußtext kommen beim Export automatisch dazu.
        </p>
        {dokument ? (
          <PmEditor inhalt={dokument} titel={w.titel} geaendert={setDokument} />
        ) : (
          <p className="text-gray-500">Lädt …</p>
        )}
      </Karte>

      <Karte titel="Notizen (intern)">
        <textarea value={w.notizen} onChange={setze('notizen')} rows={3} className={eingabe} />
      </Karte>

      <div className="flex flex-wrap gap-2">
        <button type="submit" className={knopfPrimaer}>
          Speichern
        </button>
        <button type="button" onClick={() => navigate(-1)} className={knopfSekundaer}>
          Abbrechen
        </button>
        {!istNeu && (
          <button type="button" onClick={loeschen} className={`${knopfGefahr} ml-auto`}>
            Löschen
          </button>
        )}
      </div>
    </form>
  )
}
