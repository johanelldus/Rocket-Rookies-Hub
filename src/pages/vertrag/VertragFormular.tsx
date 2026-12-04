import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { VERTRAG_TYPEN, type Vertrag } from '../../lib/typen'
import { leerZuNull, zahlAusEingabe } from '../../lib/format'
import { dateiHochladen, dateiLoeschen, dateiOeffnen } from '../../lib/dateien'
import { nachweiseLoeschen, nachweisPfadeVonVertraegen } from '../../lib/leistungen'
import { eingabe, Feld, Fehler, Karte, knopfGefahr, knopfPrimaer, knopfSekundaer } from '../../components/Formular'

/**
 * Neuer Vertrag:      /partner/:partnerId/vertrag/neu
 * Vertrag bearbeiten: /vertrag/:id
 */
export function VertragFormular() {
  const { id, partnerId: partnerIdAusUrl } = useParams()
  const navigate = useNavigate()
  const istNeu = !id

  const [partnerId, setPartnerId] = useState(partnerIdAusUrl ?? '')
  const [partnerName, setPartnerName] = useState('')
  const [typ, setTyp] = useState<string>('Hauptvertrag')
  const [beginn, setBeginn] = useState('')
  const [ende, setEnde] = useState('')
  const [frist, setFrist] = useState('')
  const [geld, setGeld] = useState('')
  const [sach, setSach] = useState('')
  const [verlaengerung, setVerlaengerung] = useState(false)
  const [notizen, setNotizen] = useState('')
  const [pdfPfad, setPdfPfad] = useState<string | null>(null)
  const [neuesPdf, setNeuesPdf] = useState<File | null>(null)
  const [pdfEntfernen, setPdfEntfernen] = useState(false)

  const [fehler, setFehler] = useState<string | null>(null)
  const [speichert, setSpeichert] = useState(false)

  // Bestehenden Vertrag laden
  useEffect(() => {
    if (istNeu) return
    supabase
      .from('vertrag')
      .select('*')
      .eq('id', id)
      .single()
      .then(({ data, error }) => {
        if (error) return setFehler(error.message)
        const v = data as Vertrag
        setPartnerId(v.partner_id)
        setTyp(v.typ)
        setBeginn(v.beginn ?? '')
        setEnde(v.ende ?? '')
        setFrist(v.kuendigungsfrist_tage?.toString() ?? '')
        setGeld(v.volumen_geld?.toString() ?? '')
        setSach(v.volumen_sach ?? '')
        setVerlaengerung(v.verlaengerungsoption)
        setNotizen(v.notizen ?? '')
        setPdfPfad(v.pdf_pfad)
      })
  }, [id, istNeu])

  // Partnernamen für die Überschrift laden
  useEffect(() => {
    if (!partnerId) return
    supabase
      .from('partner')
      .select('name')
      .eq('id', partnerId)
      .single()
      .then(({ data }) => setPartnerName(data?.name ?? ''))
  }, [partnerId])

  async function speichern(e: FormEvent) {
    e.preventDefault()
    setSpeichert(true)
    setFehler(null)
    try {
      let pfad = pdfPfad
      if (neuesPdf || pdfEntfernen) pfad = null
      if (neuesPdf) pfad = await dateiHochladen('vertraege', `partner/${partnerId}`, neuesPdf)

      const werte = {
        partner_id: partnerId,
        typ,
        beginn: leerZuNull(beginn),
        ende: leerZuNull(ende),
        kuendigungsfrist_tage: frist === '' ? null : Number(frist),
        volumen_geld: zahlAusEingabe(geld),
        volumen_sach: leerZuNull(sach),
        verlaengerungsoption: verlaengerung,
        notizen: leerZuNull(notizen),
        pdf_pfad: pfad,
      }
      if (werte.volumen_geld != null && Number.isNaN(werte.volumen_geld)) {
        throw new Error('Geldvolumen ist keine gültige Zahl.')
      }

      const { error } = istNeu
        ? await supabase.from('vertrag').insert(werte)
        : await supabase.from('vertrag').update(werte).eq('id', id)
      if (error) {
        if (error.message.includes('vertrag_ende_nach_beginn')) throw new Error('Das Ende liegt vor dem Beginn.')
        throw new Error(error.message)
      }

      if (pdfPfad && pdfPfad !== pfad) await dateiLoeschen('vertraege', pdfPfad)
      navigate(`/partner/${partnerId}`)
    } catch (err) {
      setFehler((err as Error).message)
      setSpeichert(false)
    }
  }

  async function loeschen() {
    if (!confirm('Vertrag mit allen zugehörigen Leistungen endgültig löschen?')) return
    const nachweise = await nachweisPfadeVonVertraegen([id!])
    const { error } = await supabase.from('vertrag').delete().eq('id', id)
    if (error) return setFehler(error.message)
    await dateiLoeschen('vertraege', pdfPfad)
    await nachweiseLoeschen(nachweise)
    navigate(`/partner/${partnerId}`)
  }

  return (
    <form onSubmit={speichern} className="space-y-4">
      <h1 className="text-2xl text-lila">
        {istNeu ? 'Neuer Vertrag' : 'Vertrag bearbeiten'}
        {partnerName && <span className="block text-base text-gray-500">{partnerName}</span>}
      </h1>
      <Fehler text={fehler} />

      <Karte>
        <div className="grid gap-4 sm:grid-cols-2">
          <Feld label="Typ">
            <select value={typ} onChange={(e) => setTyp(e.target.value)} className={eingabe}>
              {VERTRAG_TYPEN.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </Feld>
          <Feld label="Kündigungsfrist (Tage)">
            <input type="number" min={0} value={frist} onChange={(e) => setFrist(e.target.value)} className={eingabe} />
          </Feld>
          <Feld label="Beginn">
            <input type="date" value={beginn} onChange={(e) => setBeginn(e.target.value)} className={eingabe} />
          </Feld>
          <Feld label="Ende">
            <input type="date" value={ende} onChange={(e) => setEnde(e.target.value)} className={eingabe} />
          </Feld>
          <Feld label="Volumen Geld (€)">
            <input
              inputMode="decimal"
              placeholder="z. B. 3000"
              value={geld}
              onChange={(e) => setGeld(e.target.value)}
              className={eingabe}
            />
          </Feld>
          <Feld label="Volumen Sachleistung">
            <input
              placeholder="z. B. Fahrzeug, Material"
              value={sach}
              onChange={(e) => setSach(e.target.value)}
              className={eingabe}
            />
          </Feld>
          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <input type="checkbox" checked={verlaengerung} onChange={(e) => setVerlaengerung(e.target.checked)} />
            Verlängerungsoption
          </label>
          <Feld label="Notizen" breit>
            <textarea rows={3} value={notizen} onChange={(e) => setNotizen(e.target.value)} className={eingabe} />
          </Feld>
        </div>
      </Karte>

      <Karte titel="Vertrags-PDF">
        <div className="flex flex-wrap items-center gap-4">
          {pdfPfad && !pdfEntfernen && !neuesPdf && (
            <button type="button" onClick={() => dateiOeffnen('vertraege', pdfPfad)} className="text-lila underline">
              Aktuelles PDF öffnen
            </button>
          )}
          <input
            type="file"
            accept="application/pdf"
            onChange={(e) => setNeuesPdf(e.target.files?.[0] ?? null)}
            className="text-sm"
          />
          {pdfPfad && !neuesPdf && (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={pdfEntfernen} onChange={(e) => setPdfEntfernen(e.target.checked)} />
              PDF entfernen
            </label>
          )}
        </div>
        <p className="mt-2 text-xs text-gray-500">Nur PDF, max. 20 MB.</p>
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
            Vertrag löschen
          </button>
        )}
      </div>
    </form>
  )
}
