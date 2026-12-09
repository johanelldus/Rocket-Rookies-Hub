import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { MEDIUM_ARTEN, type MediumArt, type Veroeffentlichung } from '../../lib/typen'
import { heuteIso } from '../../lib/leistungen'
import { linkFehler } from '../../lib/sicherheit'
import { dateiHochladen, dateiLoeschen, dateiOeffnen } from '../../lib/dateien'
import { eingabe, Feld, Fehler, Karte, knopfGefahr, knopfPrimaer, knopfSekundaer } from '../../components/Formular'

type Werte = {
  datum: string
  medium: string
  art: MediumArt
  titel: string
  journalist: string
  link: string
  pressemitteilung_id: string
  notizen: string
}

/**
 * Neu: /presse/veroeffentlichung/neu (optional ?pm=<id>) · Bearbeiten: /presse/veroeffentlichung/:id
 * Nachweis (Screenshot/PDF des Artikels) liegt im privaten Bucket „nachweise“.
 */
export function VeroeffentlichungFormular() {
  const { id } = useParams()
  const [suche] = useSearchParams()
  const navigate = useNavigate()
  const istNeu = !id
  const [w, setW] = useState<Werte>({
    datum: heuteIso(),
    medium: '',
    art: 'Print',
    titel: '',
    journalist: '',
    link: '',
    pressemitteilung_id: suche.get('pm') ?? '',
    notizen: '',
  })
  const [nachweisPfad, setNachweisPfad] = useState<string | null>(null)
  const [neueDatei, setNeueDatei] = useState<File | null>(null)
  const [nachweisEntfernen, setNachweisEntfernen] = useState(false)
  const [pms, setPms] = useState<{ id: string; titel: string; veroeffentlicht_am: string | null }[]>([])
  const [vorschlaege, setVorschlaege] = useState<{ medien: string[]; journalisten: string[] }>({
    medien: [],
    journalisten: [],
  })
  const [fehler, setFehler] = useState<string | null>(null)
  const [speichert, setSpeichert] = useState(false)

  useEffect(() => {
    // Pressemitteilungen zur Auswahl + bisherige Medien/Journalisten als Vorschläge
    supabase
      .from('pressemitteilung')
      .select('id, titel, veroeffentlicht_am')
      .order('veroeffentlicht_am', { ascending: false, nullsFirst: false })
      .then(({ data }) => setPms(data ?? []))
    supabase
      .from('veroeffentlichung')
      .select('medium, journalist')
      .then(({ data }) => {
        const liste = data ?? []
        const eindeutig = (werte: (string | null)[]) =>
          [...new Set(werte.filter((x): x is string => !!x))].sort((a, b) => a.localeCompare(b, 'de'))
        setVorschlaege({
          medien: eindeutig(liste.map((d) => d.medium)),
          journalisten: eindeutig(liste.map((d) => d.journalist)),
        })
      })
    if (istNeu) return
    supabase
      .from('veroeffentlichung')
      .select('*')
      .eq('id', id)
      .single()
      .then(({ data, error }) => {
        if (error) return setFehler(error.message)
        const v = data as Veroeffentlichung
        setW({
          datum: v.datum,
          medium: v.medium,
          art: v.art,
          titel: v.titel ?? '',
          journalist: v.journalist ?? '',
          link: v.link ?? '',
          pressemitteilung_id: v.pressemitteilung_id ?? '',
          notizen: v.notizen ?? '',
        })
        setNachweisPfad(v.nachweis_pfad)
      })
  }, [id, istNeu])

  const setze = (feld: keyof Werte) => (e: { target: { value: string } }) => setW({ ...w, [feld]: e.target.value })

  async function speichern(e: FormEvent) {
    e.preventDefault()
    setFehler(null)
    if (!w.medium.trim()) return setFehler('Bitte das Medium angeben (z. B. Freie Presse).')
    const lf = w.link.trim() ? linkFehler(w.link.trim()) : null
    if (lf) return setFehler(lf)
    setSpeichert(true)
    try {
      // Neue Datei zuerst hochladen; alte erst NACH erfolgreichem Speichern löschen
      let pfad = nachweisEntfernen ? null : nachweisPfad
      if (neueDatei) pfad = await dateiHochladen('nachweise', 'presse', neueDatei)
      const werte = {
        datum: w.datum,
        medium: w.medium.trim(),
        art: w.art,
        titel: w.titel.trim() || null,
        journalist: w.journalist.trim() || null,
        link: w.link.trim() || null,
        pressemitteilung_id: w.pressemitteilung_id || null,
        notizen: w.notizen.trim() || null,
        nachweis_pfad: pfad,
      }
      const { error } = istNeu
        ? await supabase.from('veroeffentlichung').insert(werte)
        : await supabase.from('veroeffentlichung').update(werte).eq('id', id)
      if (error) {
        if (neueDatei && pfad) await dateiLoeschen('nachweise', pfad)
        throw new Error(error.message)
      }
      if (nachweisPfad && pfad !== nachweisPfad) await dateiLoeschen('nachweise', nachweisPfad)
      navigate(
        w.pressemitteilung_id && suche.get('pm') ? `/presse/mitteilung/${w.pressemitteilung_id}` : '/presse/reporting',
      )
    } catch (err) {
      setFehler((err as Error).message)
    }
    setSpeichert(false)
  }

  async function loeschen() {
    if (!confirm('Diese Veröffentlichung löschen?')) return
    const { error } = await supabase.from('veroeffentlichung').delete().eq('id', id)
    if (error) return setFehler(error.message)
    await dateiLoeschen('nachweise', nachweisPfad)
    navigate('/presse/reporting')
  }

  return (
    <form onSubmit={speichern} className="space-y-4">
      <h1 className="text-3xl">{istNeu ? 'Veröffentlichung erfassen' : 'Veröffentlichung bearbeiten'}</h1>
      <Fehler text={fehler} />
      <Karte>
        <div className="grid gap-3 sm:grid-cols-2">
          <Feld label="Datum *">
            <input type="date" value={w.datum} onChange={setze('datum')} className={eingabe} required />
          </Feld>
          <Feld label="Art">
            <select value={w.art} onChange={setze('art')} className={eingabe}>
              {MEDIUM_ARTEN.map((a) => (
                <option key={a}>{a}</option>
              ))}
            </select>
          </Feld>
          <Feld label="Medium * (wo erschienen)">
            <input
              value={w.medium}
              onChange={setze('medium')}
              list="medien"
              className={eingabe}
              placeholder="z. B. Freie Presse"
              required
            />
            <datalist id="medien">
              {vorschlaege.medien.map((m) => (
                <option key={m} value={m} />
              ))}
            </datalist>
          </Feld>
          <Feld label="Journalist/in (wer hat geschrieben)">
            <input value={w.journalist} onChange={setze('journalist')} list="journalisten" className={eingabe} />
            <datalist id="journalisten">
              {vorschlaege.journalisten.map((j) => (
                <option key={j} value={j} />
              ))}
            </datalist>
          </Feld>
          <Feld label="Titel / Überschrift" breit>
            <input value={w.titel} onChange={setze('titel')} className={eingabe} />
          </Feld>
          <Feld label="Link" breit>
            <input type="url" value={w.link} onChange={setze('link')} className={eingabe} placeholder="https://…" />
          </Feld>
          <Feld label="Zu welcher Pressemitteilung?" breit>
            <select value={w.pressemitteilung_id} onChange={setze('pressemitteilung_id')} className={eingabe}>
              <option value="">– keine –</option>
              {pms.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.veroeffentlicht_am ? `${p.veroeffentlicht_am.split('-').reverse().join('.')} · ` : ''}
                  {p.titel}
                </option>
              ))}
            </select>
          </Feld>
        </div>
      </Karte>

      <Karte titel="Nachweis">
        <p className="mb-2 text-xs text-gray-500">
          Screenshot oder PDF des Artikels (PNG, JPG, WebP, PDF · max. 20 MB).
        </p>
        {nachweisPfad && !nachweisEntfernen && !neueDatei && (
          <div className="mb-2 flex gap-3 text-sm">
            <button
              type="button"
              onClick={() => dateiOeffnen('nachweise', nachweisPfad)}
              className="font-bold text-tuerkis-dunkel"
            >
              Vorhandenen Nachweis öffnen
            </button>
            <button type="button" onClick={() => setNachweisEntfernen(true)} className="text-red-700">
              entfernen
            </button>
          </div>
        )}
        <input
          type="file"
          accept="application/pdf,image/png,image/jpeg,image/webp"
          onChange={(e) => setNeueDatei(e.target.files?.[0] ?? null)}
          className="text-sm"
        />
      </Karte>

      <Karte titel="Notizen">
        <textarea value={w.notizen} onChange={setze('notizen')} rows={3} className={eingabe} />
      </Karte>

      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={speichert} className={knopfPrimaer}>
          {speichert ? 'Speichert …' : 'Speichern'}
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
