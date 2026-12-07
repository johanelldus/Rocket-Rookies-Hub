import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import {
  LEISTUNG_KATEGORIEN,
  LEISTUNG_STATUS,
  type AthletKurz,
  type Leistung,
} from '../../lib/typen'
import { datum, leerZuNull } from '../../lib/format'
import { dateiHochladen, dateiLoeschen, dateiOeffnen } from '../../lib/dateien'
import { eingabe, Feld, Fehler, Karte, knopfGefahr, knopfPrimaer, knopfSekundaer } from '../../components/Formular'
import { linkFehler } from '../../lib/sicherheit'

/**
 * Neue Leistung:      /vertrag/:vertragId/leistung/neu
 * Leistung bearbeiten: /leistung/:id
 */
export function LeistungFormular() {
  const { id, vertragId: vertragIdAusUrl } = useParams()
  const navigate = useNavigate()
  const istNeu = !id

  const [vertragId, setVertragId] = useState(vertragIdAusUrl ?? '')
  const [partnerId, setPartnerId] = useState('')
  const [ueberschrift, setUeberschrift] = useState('')
  const [athleten, setAthleten] = useState<AthletKurz[]>([])

  const [titel, setTitel] = useState('')
  const [kategorie, setKategorie] = useState<string>('Sonstiges')
  const [soll, setSoll] = useState('1')
  const [ist, setIst] = useState('0')
  const [faellig, setFaellig] = useState('')
  const [status, setStatus] = useState<string>('offen')
  const [athletId, setAthletId] = useState('')
  const [link, setLink] = useState('')
  const [notizen, setNotizen] = useState('')
  const [nachweisPfad, setNachweisPfad] = useState<string | null>(null)
  const [neueDatei, setNeueDatei] = useState<File | null>(null)
  const [dateiEntfernen, setDateiEntfernen] = useState(false)

  const [fehler, setFehler] = useState<string | null>(null)
  const [speichert, setSpeichert] = useState(false)

  // Bestehende Leistung laden
  useEffect(() => {
    if (istNeu) return
    supabase
      .from('leistung')
      .select('*')
      .eq('id', id)
      .single()
      .then(({ data, error }) => {
        if (error) return setFehler(error.message)
        const l = data as Leistung
        setVertragId(l.vertrag_id)
        setTitel(l.titel)
        setKategorie(l.kategorie)
        setSoll(String(l.soll_anzahl))
        setIst(String(l.ist_anzahl))
        setFaellig(l.faellig_am ?? '')
        setStatus(l.status)
        setAthletId(l.athlet_id ?? '')
        setLink(l.nachweis_link ?? '')
        setNotizen(l.notizen ?? '')
        setNachweisPfad(l.nachweis_pfad)
      })
  }, [id, istNeu])

  // Vertrag + Partner für Überschrift und partner_id laden
  useEffect(() => {
    if (!vertragId) return
    supabase
      .from('vertrag')
      .select('partner_id, typ, beginn, ende, partner(name)')
      .eq('id', vertragId)
      .single()
      .then(({ data }) => {
        if (!data) return
        const v = data as unknown as {
          partner_id: string
          typ: string
          beginn: string | null
          ende: string | null
          partner: { name: string }
        }
        setPartnerId(v.partner_id)
        setUeberschrift(`${v.partner.name} · ${v.typ} ${datum(v.beginn)} – ${datum(v.ende)}`)
      })
  }, [vertragId])

  // Aktive Athleten für die optionale Zuordnung
  useEffect(() => {
    supabase
      .from('athlet')
      .select('id, vorname, nachname')
      .eq('aktiv', true)
      .order('nachname')
      .then(({ data }) => setAthleten((data as AthletKurz[]) ?? []))
  }, [])

  async function speichern(e: FormEvent) {
    e.preventDefault()
    setSpeichert(true)
    setFehler(null)
    try {
      const fehlerLink = linkFehler(link)
      if (fehlerLink) throw new Error(fehlerLink)

      let pfad = nachweisPfad
      if (neueDatei || dateiEntfernen) pfad = null
      if (neueDatei) pfad = await dateiHochladen('nachweise', `leistung/${vertragId}`, neueDatei)

      const werte = {
        vertrag_id: vertragId,
        partner_id: partnerId,
        titel: titel.trim(),
        kategorie,
        soll_anzahl: Number(soll) || 0,
        ist_anzahl: Number(ist) || 0,
        faellig_am: leerZuNull(faellig),
        status,
        athlet_id: leerZuNull(athletId),
        nachweis_link: leerZuNull(link),
        nachweis_pfad: pfad,
        notizen: leerZuNull(notizen),
      }
      const { error } = istNeu
        ? await supabase.from('leistung').insert(werte)
        : await supabase.from('leistung').update(werte).eq('id', id)
      if (error) throw new Error(error.message)

      if (nachweisPfad && nachweisPfad !== pfad) await dateiLoeschen('nachweise', nachweisPfad)
      navigate(-1)
    } catch (err) {
      setFehler((err as Error).message)
      setSpeichert(false)
    }
  }

  async function loeschen() {
    if (!confirm(`Leistung „${titel}“ löschen?`)) return
    const { error } = await supabase.from('leistung').delete().eq('id', id)
    if (error) return setFehler(error.message)
    await dateiLoeschen('nachweise', nachweisPfad)
    navigate(-1)
  }

  return (
    <form onSubmit={speichern} className="space-y-4">
      <h1 className="text-3xl">
        {istNeu ? 'Neue Leistung' : 'Leistung bearbeiten'}
        {ueberschrift && <span className="block text-base normal-case text-gray-500">{ueberschrift}</span>}
      </h1>
      <Fehler text={fehler} />

      <Karte>
        <div className="grid gap-4 sm:grid-cols-2">
          <Feld label="Titel *" breit>
            <input
              required
              placeholder="z. B. Instagram-Post mit Logo"
              value={titel}
              onChange={(e) => setTitel(e.target.value)}
              className={eingabe}
            />
          </Feld>
          <Feld label="Kategorie">
            <select value={kategorie} onChange={(e) => setKategorie(e.target.value)} className={eingabe}>
              {LEISTUNG_KATEGORIEN.map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </Feld>
          <Feld label="Status">
            <select value={status} onChange={(e) => setStatus(e.target.value)} className={eingabe}>
              {LEISTUNG_STATUS.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </Feld>
          <Feld label="Soll-Anzahl">
            <input type="number" min={0} value={soll} onChange={(e) => setSoll(e.target.value)} className={eingabe} />
          </Feld>
          <Feld label="Ist-Anzahl">
            <input type="number" min={0} value={ist} onChange={(e) => setIst(e.target.value)} className={eingabe} />
          </Feld>
          <Feld label="Fällig am">
            <input type="date" value={faellig} onChange={(e) => setFaellig(e.target.value)} className={eingabe} />
          </Feld>
          <Feld label="Athlet/in (optional)">
            <select value={athletId} onChange={(e) => setAthletId(e.target.value)} className={eingabe}>
              <option value="">– keine/r –</option>
              {athleten.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.vorname} {a.nachname}
                </option>
              ))}
            </select>
          </Feld>
          <Feld label="Notizen" breit>
            <textarea rows={3} value={notizen} onChange={(e) => setNotizen(e.target.value)} className={eingabe} />
          </Feld>
        </div>
      </Karte>

      <Karte titel="Nachweis">
        <div className="space-y-3">
          <Feld label="Link (z. B. zum Post oder Artikel)">
            <input
              type="url"
              placeholder="https://…"
              value={link}
              onChange={(e) => setLink(e.target.value)}
              className={eingabe}
            />
          </Feld>
          <div className="flex flex-wrap items-center gap-4">
            {nachweisPfad && !dateiEntfernen && !neueDatei && (
              <button
                type="button"
                onClick={() => dateiOeffnen('nachweise', nachweisPfad)}
                className="text-lila underline"
              >
                Aktuelle Datei öffnen
              </button>
            )}
            <input
              type="file"
              accept="application/pdf,image/png,image/jpeg,image/webp"
              onChange={(e) => setNeueDatei(e.target.files?.[0] ?? null)}
              className="text-sm"
            />
            {nachweisPfad && !neueDatei && (
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={dateiEntfernen} onChange={(e) => setDateiEntfernen(e.target.checked)} />
                Datei entfernen
              </label>
            )}
          </div>
          <p className="text-xs text-gray-500">PDF oder Bild (z. B. Screenshot), max. 20 MB.</p>
        </div>
      </Karte>

      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={speichert || !partnerId} className={knopfPrimaer}>
          {speichert ? 'Speichert …' : 'Speichern'}
        </button>
        <button type="button" onClick={() => navigate(-1)} className={knopfSekundaer}>
          Abbrechen
        </button>
        {!istNeu && (
          <button type="button" onClick={loeschen} className={`${knopfGefahr} ml-auto`}>
            Leistung löschen
          </button>
        )}
      </div>
    </form>
  )
}
