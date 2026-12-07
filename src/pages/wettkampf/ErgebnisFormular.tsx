import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { ERGEBNIS_STATUS, type AthletKurz, type ErgebnisStatus, type WettkampfErgebnis } from '../../lib/typen'
import { zeitText } from '../../lib/format'
import { zeitZuSekunden } from '../../lib/wettkampf/parser'
import { eingabe, Feld, Fehler, Karte, knopfGefahr, knopfPrimaer, knopfSekundaer } from '../../components/Formular'

// Zeitfelder werden als Text "m:ss,t" bearbeitet
const ZEITFELDER = [
  ['laufzeit_s', 'Laufzeit'],
  ['gesamtzeit_s', 'Gesamtzeit'],
  ['strafzeit_s', 'Strafzeit (Einzel)'],
  ['netto_laufzeit_s', 'Netto-Laufzeit'],
  ['schiesszeit_s', 'Schießzeit'],
  ['siegerzeit_s', 'Siegerzeit der Klasse'],
  ['beste_laufzeit_s', 'Beste Laufzeit der Klasse'],
] as const
type Zeitfeld = (typeof ZEITFELDER)[number][0]

/**
 * Manuelle Eingabe/Korrektur eines Ergebnisses.
 * Neu: /wettkaempfe/:wettkampfId/ergebnis/neu · Bearbeiten: /ergebnis/:id
 * Rückstände und Prozente werden aus Sieger-/Bestzeit berechnet, wenn sie leer sind.
 */
export function ErgebnisFormular() {
  const { id, wettkampfId: wkAusUrl } = useParams()
  const navigate = useNavigate()
  const istNeu = !id

  const [wettkampfId, setWettkampfId] = useState(wkAusUrl ?? '')
  const [athleten, setAthleten] = useState<AthletKurz[]>([])
  const [athletId, setAthletId] = useState('')
  const [status, setStatus] = useState<ErgebnisStatus>('Ziel')
  const [ak, setAk] = useState('')
  const [platz, setPlatz] = useState('')
  const [teilnehmer, setTeilnehmer] = useState('')
  const [laufrang, setLaufrang] = useState('')
  const [punkte, setPunkte] = useState('')
  const [fehlerText, setFehlerText] = useState('')
  const [runden, setRunden] = useState('')
  const [zeiten, setZeiten] = useState<Record<Zeitfeld, string>>(
    Object.fromEntries(ZEITFELDER.map(([k]) => [k, ''])) as Record<Zeitfeld, string>,
  )
  const [notizen, setNotizen] = useState('')
  const [fehler, setFehler] = useState<string | null>(null)
  // Basis für Laufrang/Lauf-Rückstand: Netto (Test-App) oder offizielle Laufzeit (DP).
  // Bleibt beim Bearbeiten die Basis, mit der importiert wurde.
  const [nettoBasis, setNettoBasis] = useState<boolean | null>(null)

  useEffect(() => {
    supabase
      .from('athlet')
      .select('id, vorname, nachname')
      .order('nachname')
      .then(({ data }) => setAthleten((data as AthletKurz[]) ?? []))
    if (istNeu) return
    supabase
      .from('wettkampf_ergebnis')
      .select('*')
      .eq('id', id)
      .single()
      .then(({ data, error }) => {
        if (error) return setFehler(error.message)
        const e = data as WettkampfErgebnis
        setWettkampfId(e.wettkampf_id)
        setAthletId(e.athlet_id)
        setStatus(e.status)
        setAk(e.altersklasse ?? '')
        setPlatz(e.platz?.toString() ?? '')
        setTeilnehmer(e.teilnehmer?.toString() ?? '')
        setLaufrang(e.laufrang?.toString() ?? '')
        setPunkte(e.punkte?.toString() ?? '')
        setFehlerText(e.fehler?.join(' ') ?? '')
        setRunden(e.rundenzeiten_s?.map((r) => zeitText(r)).join(' ') ?? '')
        setZeiten(Object.fromEntries(ZEITFELDER.map(([k]) => [k, e[k] == null ? '' : zeitText(e[k])])) as Record<Zeitfeld, string>)
        setNotizen(e.notizen ?? '')
        setNettoBasis(e.netto_laufzeit_s != null)
      })
  }, [id, istNeu])

  const ganzzahl = (t: string) => (t.trim() === '' ? null : Number.parseInt(t))

  async function speichern(ev: FormEvent) {
    ev.preventDefault()
    setFehler(null)
    try {
      const z = Object.fromEntries(ZEITFELDER.map(([k]) => [k, zeitZuSekunden(zeiten[k])])) as Record<Zeitfeld, number | null>
      for (const [k, label] of ZEITFELDER) {
        if (zeiten[k].trim() && z[k] === null) throw new Error(`${label}: Format m:ss,t (z. B. 19:15,8)`)
      }
      const fehlerListe = fehlerText.trim() ? fehlerText.trim().split(/[\s,;+]+/).map(Number) : null
      if (fehlerListe?.some((f) => !Number.isInteger(f) || f < 0 || f > 5)) throw new Error('Fehler: Zahlen 0–5, z. B. "0 1 2 0".')
      const rundenListe = runden.trim() ? runden.trim().split(/\s+/).map(zeitZuSekunden) : null
      if (rundenListe?.some((r) => r === null)) throw new Error('Rundenzeiten: z. B. "6:01,0 6:10,5".')

      // Rückstände berechnen, wo möglich
      const basisNetto = nettoBasis ?? z.netto_laufzeit_s != null
      const lauf = basisNetto ? z.netto_laufzeit_s : z.laufzeit_s
      const r1 = (x: number) => Math.round(x * 10) / 10
      const pz = (teil: number, ganz: number) => Math.round((teil / ganz) * 10000) / 100
      const werte = {
        wettkampf_id: wettkampfId,
        athlet_id: athletId,
        status,
        altersklasse: ak.trim() || null,
        platz: status === 'Ziel' ? ganzzahl(platz) : null,
        teilnehmer: ganzzahl(teilnehmer),
        laufrang: status === 'Ziel' ? ganzzahl(laufrang) : null,
        punkte: ganzzahl(punkte),
        fehler: fehlerListe,
        rundenzeiten_s: rundenListe as number[] | null,
        ...z,
        rueckstand_s: z.gesamtzeit_s != null && z.siegerzeit_s != null ? r1(z.gesamtzeit_s - z.siegerzeit_s) : null,
        rueckstand_prozent: z.gesamtzeit_s != null && z.siegerzeit_s ? pz(z.gesamtzeit_s - z.siegerzeit_s, z.siegerzeit_s) : null,
        lauf_rueckstand_s: lauf != null && z.beste_laufzeit_s != null ? r1(lauf - z.beste_laufzeit_s) : null,
        lauf_rueckstand_prozent: lauf != null && z.beste_laufzeit_s ? pz(lauf - z.beste_laufzeit_s, z.beste_laufzeit_s) : null,
        notizen: notizen.trim() || null,
      }
      const { error } = istNeu
        ? await supabase.from('wettkampf_ergebnis').insert(werte)
        : await supabase.from('wettkampf_ergebnis').update(werte).eq('id', id)
      if (error) throw new Error(error.message.includes('unique') ? 'Für diese Person gibt es schon ein Ergebnis.' : error.message)
      navigate(`/wettkaempfe/${wettkampfId}`)
    } catch (err) {
      setFehler((err as Error).message)
    }
  }

  async function loeschen() {
    if (!confirm('Ergebnis löschen?')) return
    const { error } = await supabase.from('wettkampf_ergebnis').delete().eq('id', id)
    if (error) return setFehler(error.message)
    navigate(`/wettkaempfe/${wettkampfId}`)
  }

  return (
    <form onSubmit={speichern} className="space-y-4">
      <h1 className="text-3xl">{istNeu ? 'Ergebnis eintragen' : 'Ergebnis bearbeiten'}</h1>
      <Fehler text={fehler} />

      <Karte>
        <div className="grid gap-4 sm:grid-cols-3">
          <Feld label="Athlet/in *">
            <select required value={athletId} onChange={(e) => setAthletId(e.target.value)} className={eingabe}>
              <option value="">– wählen –</option>
              {athleten.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.vorname} {a.nachname}
                </option>
              ))}
            </select>
          </Feld>
          <Feld label="Status">
            <select value={status} onChange={(e) => setStatus(e.target.value as ErgebnisStatus)} className={eingabe}>
              {ERGEBNIS_STATUS.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </Feld>
          <Feld label="Altersklasse">
            <input value={ak} onChange={(e) => setAk(e.target.value)} className={eingabe} />
          </Feld>
          <Feld label="Platz">
            <input type="number" min={1} value={platz} onChange={(e) => setPlatz(e.target.value)} className={eingabe} />
          </Feld>
          <Feld label="Teilnehmer (im Ziel, Klasse)">
            <input type="number" min={1} value={teilnehmer} onChange={(e) => setTeilnehmer(e.target.value)} className={eingabe} />
          </Feld>
          <Feld label="Laufrang">
            <input type="number" min={1} value={laufrang} onChange={(e) => setLaufrang(e.target.value)} className={eingabe} />
          </Feld>
          <Feld label="Fehler je Schießen">
            <input placeholder="z. B. 0 1 2 0" value={fehlerText} onChange={(e) => setFehlerText(e.target.value)} className={eingabe} />
          </Feld>
          <Feld label="DP-Punkte">
            <input type="number" value={punkte} onChange={(e) => setPunkte(e.target.value)} className={eingabe} />
          </Feld>
          <Feld label="Rundenzeiten">
            <input placeholder="z. B. 6:01,0 6:10,5" value={runden} onChange={(e) => setRunden(e.target.value)} className={eingabe} />
          </Feld>
          {ZEITFELDER.map(([k, label]) => (
            <Feld key={k} label={label}>
              <input
                placeholder="m:ss,t"
                value={zeiten[k]}
                onChange={(e) => setZeiten({ ...zeiten, [k]: e.target.value })}
                className={eingabe}
              />
            </Feld>
          ))}
          <Feld label="Notizen" breit>
            <input value={notizen} onChange={(e) => setNotizen(e.target.value)} className={eingabe} />
          </Feld>
        </div>
        <p className="mt-3 text-xs text-gray-500">
          Rückstände werden aus Sieger- bzw. bester Laufzeit berechnet. Netto-Laufzeit = Laufzeit ohne Schießstand und Strafrunden (falls bekannt).
        </p>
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
