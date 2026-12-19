import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import type { Athlet } from '../../lib/typen'
import { leerZuNull } from '../../lib/format'
import { bildVerkleinern, dateiHochladen, dateiLoeschen } from '../../lib/dateien'
import { VORSCHLAEGE_DISZIPLIN, VORSCHLAEGE_KADER } from '../../lib/athleten'
import { eingabe, Feld, Fehler, Karte, knopfPrimaer, knopfSekundaer } from '../../components/Formular'
import { Foto } from '../../components/Foto'

// Alle Textfelder des Formulars (Name im State = Spaltenname in der DB)
type Textfelder = {
  vorname: string
  nachname: string
  geburtsdatum: string
  geschlecht: string
  verein: string
  schule_ausbildung: string
  trainingsgruppe: string
  kaderstatus: string
  disziplin: string
  schiesshand: string
  groesse_bekleidung: string
  groesse_rennanzug: string
  bildrechte_datum: string
  notizen: string
}

const LEER: Textfelder = {
  vorname: '',
  nachname: '',
  geburtsdatum: '',
  geschlecht: '',
  verein: '',
  schule_ausbildung: '',
  trainingsgruppe: '',
  kaderstatus: '',
  disziplin: 'Biathlon',
  schiesshand: '',
  groesse_bekleidung: '',
  groesse_rennanzug: '',
  bildrechte_datum: '',
  notizen: '',
}

/** Neu: /athleten/neu · Bearbeiten: /athleten/:id/bearbeiten */
export function AthletFormular() {
  const { id } = useParams()
  const navigate = useNavigate()
  const istNeu = !id

  const [f, setF] = useState<Textfelder>(LEER)
  const [bildrechte, setBildrechte] = useState(false)
  const [aktiv, setAktiv] = useState(true)
  const [fotoPfad, setFotoPfad] = useState<string | null>(null)
  const [neuesFoto, setNeuesFoto] = useState<File | null>(null)
  const [fotoEntfernen, setFotoEntfernen] = useState(false)
  // Vorhandene Werte für Vorschlagslisten (Trainingsgruppe, Kader, Verein)
  const [vorhanden, setVorhanden] = useState<{ gruppen: string[]; kader: string[]; vereine: string[] }>({
    gruppen: [],
    kader: [],
    vereine: [],
  })

  const [fehler, setFehler] = useState<string | null>(null)
  const [speichert, setSpeichert] = useState(false)

  /** Ein Textfeld ändern */
  const setze = (feld: keyof Textfelder) => (e: { target: { value: string } }) =>
    setF((alt) => ({ ...alt, [feld]: e.target.value }))

  useEffect(() => {
    if (istNeu) return
    supabase
      .from('athlet')
      .select('*')
      .eq('id', id)
      .single()
      .then(({ data, error }) => {
        if (error) return setFehler(error.message)
        const a = data as Athlet
        // null → '' für die Eingabefelder
        const werte = { ...LEER }
        for (const k of Object.keys(LEER) as (keyof Textfelder)[]) werte[k] = (a[k] as string | null) ?? ''
        setF(werte)
        setBildrechte(a.bildrechte_einwilligung)
        setAktiv(a.aktiv)
        setFotoPfad(a.foto_pfad)
      })
  }, [id, istNeu])

  useEffect(() => {
    supabase
      .from('athlet')
      .select('trainingsgruppe, kaderstatus, verein')
      .then(({ data }) => {
        const eindeutig = (l: (string | null)[]) => [...new Set(l.filter((x): x is string => !!x))].sort()
        setVorhanden({
          gruppen: eindeutig((data ?? []).map((d) => d.trainingsgruppe)),
          kader: eindeutig([...VORSCHLAEGE_KADER, ...(data ?? []).map((d) => d.kaderstatus)]),
          vereine: eindeutig((data ?? []).map((d) => d.verein)),
        })
      })
  }, [])

  async function speichern(e: FormEvent) {
    e.preventDefault()
    setSpeichert(true)
    setFehler(null)
    try {
      let pfad = fotoPfad
      if (neuesFoto || fotoEntfernen) pfad = null
      if (neuesFoto) pfad = await dateiHochladen('athleten-fotos', 'athlet', await bildVerkleinern(neuesFoto))

      // Alle Textfelder: leer → null
      const werte: Record<string, unknown> = {}
      for (const [k, v] of Object.entries(f)) werte[k] = leerZuNull(v)
      werte.vorname = f.vorname.trim()
      werte.nachname = f.nachname.trim()
      werte.bildrechte_einwilligung = bildrechte
      if (!bildrechte) werte.bildrechte_datum = null
      werte.aktiv = aktiv
      werte.foto_pfad = pfad

      const { data, error } = istNeu
        ? await supabase.from('athlet').insert(werte).select('id').single()
        : await supabase.from('athlet').update(werte).eq('id', id).select('id').single()
      if (error) throw new Error(error.message)

      if (fotoPfad && fotoPfad !== pfad) await dateiLoeschen('athleten-fotos', fotoPfad)
      navigate(`/athleten/${data.id}`)
    } catch (err) {
      setFehler((err as Error).message)
      setSpeichert(false)
    }
  }

  return (
    <form onSubmit={speichern} className="space-y-4">
      <h1 className="text-3xl">{istNeu ? 'Neue/r Athlet/in' : 'Profil bearbeiten'}</h1>
      <Fehler text={fehler} />

      {/* Vorschlagslisten für Freitextfelder */}
      <datalist id="liste-gruppen">
        {vorhanden.gruppen.map((w) => (
          <option key={w} value={w} />
        ))}
      </datalist>
      <datalist id="liste-kader">
        {vorhanden.kader.map((w) => (
          <option key={w} value={w} />
        ))}
      </datalist>
      <datalist id="liste-vereine">
        {vorhanden.vereine.map((w) => (
          <option key={w} value={w} />
        ))}
      </datalist>
      <datalist id="liste-disziplin">
        {VORSCHLAEGE_DISZIPLIN.map((w) => (
          <option key={w} value={w} />
        ))}
      </datalist>

      <Karte titel="Stammdaten">
        <div className="grid gap-4 sm:grid-cols-2">
          <Feld label="Vorname *">
            <input required value={f.vorname} onChange={setze('vorname')} className={eingabe} />
          </Feld>
          <Feld label="Nachname *">
            <input required value={f.nachname} onChange={setze('nachname')} className={eingabe} />
          </Feld>
          <Feld label="Geburtsdatum">
            <input type="date" value={f.geburtsdatum} onChange={setze('geburtsdatum')} className={eingabe} />
          </Feld>
          <Feld label="Geschlecht (für die Wertungsklasse)">
            <select value={f.geschlecht} onChange={setze('geschlecht')} className={eingabe}>
              <option value="">–</option>
              <option value="w">weiblich</option>
              <option value="m">männlich</option>
            </select>
          </Feld>
          <Feld label="Verein">
            <input list="liste-vereine" value={f.verein} onChange={setze('verein')} className={eingabe} />
          </Feld>
          <Feld label="Schule / Ausbildung">
            <input value={f.schule_ausbildung} onChange={setze('schule_ausbildung')} className={eingabe} />
          </Feld>
          <Feld label="Trainingsgruppe">
            <input
              list="liste-gruppen"
              value={f.trainingsgruppe}
              onChange={setze('trainingsgruppe')}
              className={eingabe}
            />
          </Feld>
          <Feld label="Kaderstatus">
            <input list="liste-kader" value={f.kaderstatus} onChange={setze('kaderstatus')} className={eingabe} />
          </Feld>
          <Feld label="Disziplin">
            <input list="liste-disziplin" value={f.disziplin} onChange={setze('disziplin')} className={eingabe} />
          </Feld>
          <Feld label="Schießhand">
            <select value={f.schiesshand} onChange={setze('schiesshand')} className={eingabe}>
              <option value="">–</option>
              <option value="rechts">rechts</option>
              <option value="links">links</option>
            </select>
          </Feld>
          <label className="flex items-center gap-2 self-end pb-2 text-sm">
            <input type="checkbox" checked={aktiv} onChange={(e) => setAktiv(e.target.checked)} />
            Aktiv im Team
          </label>
        </div>
      </Karte>

      <Karte titel="Organisatorisches">
        <div className="grid gap-4 sm:grid-cols-2">
          <Feld label="Größe Bekleidung">
            <input
              placeholder="z. B. M, 164"
              value={f.groesse_bekleidung}
              onChange={setze('groesse_bekleidung')}
              className={eingabe}
            />
          </Feld>
          <Feld label="Größe Rennanzug">
            <input value={f.groesse_rennanzug} onChange={setze('groesse_rennanzug')} className={eingabe} />
          </Feld>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={bildrechte} onChange={(e) => setBildrechte(e.target.checked)} />
            Einwilligung Bildrechte liegt vor
          </label>
          {bildrechte && (
            <Feld label="Einwilligung vom">
              <input type="date" value={f.bildrechte_datum} onChange={setze('bildrechte_datum')} className={eingabe} />
            </Feld>
          )}
        </div>
      </Karte>

      <Karte titel="Foto">
        <div className="flex flex-wrap items-center gap-4">
          {fotoPfad && !fotoEntfernen && !neuesFoto && (
            <Foto pfad={fotoPfad} name={`${f.vorname} ${f.nachname}`} groesse="h-16 w-16" />
          )}
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => setNeuesFoto(e.target.files?.[0] ?? null)}
            className="text-sm"
          />
          {fotoPfad && !neuesFoto && (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={fotoEntfernen} onChange={(e) => setFotoEntfernen(e.target.checked)} />
              Foto entfernen
            </label>
          )}
        </div>
        <p className="mt-2 text-xs text-gray-500">
          PNG, JPG oder WebP, max. 2 MB. Wird beim Hochladen automatisch verkleinert.
        </p>
      </Karte>

      <Karte titel="Notizen">
        <textarea rows={4} value={f.notizen} onChange={setze('notizen')} className={eingabe} />
        <p className="mt-1 text-xs text-gray-500">Keine Gesundheitsdaten eintragen.</p>
      </Karte>

      <p className="text-sm text-gray-600">
        Kontakte (Erziehungsberechtigte, Notfallkontakt) legst du nach dem Speichern im Reiter „Kontakte“ an.
      </p>

      <div className="flex gap-2">
        <button type="submit" disabled={speichert} className={knopfPrimaer}>
          {speichert ? 'Speichert …' : 'Speichern'}
        </button>
        <button type="button" onClick={() => navigate(-1)} className={knopfSekundaer}>
          Abbrechen
        </button>
      </div>
    </form>
  )
}
