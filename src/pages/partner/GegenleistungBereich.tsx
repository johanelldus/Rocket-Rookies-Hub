import { useState, type FormEvent } from 'react'
import { supabase } from '../../lib/supabase'
import type { GegenleistungSponsor } from '../../lib/typen'
import { datum, euro, leerZuNull, zahlAusEingabe } from '../../lib/format'
import { heuteIso } from '../../lib/leistungen'
import { eingabe, Feld, Fehler, knopfPrimaer, knopfSekundaer } from '../../components/Formular'

type Props = {
  vertragId: string
  gegenleistungen: GegenleistungSponsor[]
  /** Nach jeder Änderung: Seite lädt neu */
  geaendert: () => void
}

/** Was der Sponsor uns aus einem Vertrag schuldet – mit Häkchen "eingegangen" */
export function GegenleistungBereich({ vertragId, gegenleistungen, geaendert }: Props) {
  // null = kein Formular, 'neu' = neue Gegenleistung, sonst ID der bearbeiteten
  const [bearbeite, setBearbeite] = useState<string | null>(null)
  const [fehler, setFehler] = useState<string | null>(null)
  const heute = heuteIso()

  async function eingangUmschalten(g: GegenleistungSponsor) {
    const { error } = await supabase
      .from('gegenleistung_sponsor')
      .update({ eingegangen: !g.eingegangen })
      .eq('id', g.id)
    if (error) setFehler(error.message)
    else geaendert()
  }

  const summe = gegenleistungen.reduce((s, g) => s + (g.betrag ?? 0), 0)
  const eingegangen = gegenleistungen.filter((g) => g.eingegangen).reduce((s, g) => s + (g.betrag ?? 0), 0)

  return (
    <div className="mt-3 rounded bg-gray-50 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm text-lila">Gegenleistungen Sponsor</h3>
        <div className="flex items-center gap-4 text-xs text-gray-600">
          {summe > 0 && (
            <span>
              {euro(eingegangen)} von {euro(summe)} eingegangen
            </span>
          )}
          {bearbeite === null && (
            <button onClick={() => setBearbeite('neu')} className="text-sm font-semibold text-tuerkis-dunkel">
              + Gegenleistung
            </button>
          )}
        </div>
      </div>
      <Fehler text={fehler} />

      {gegenleistungen.length === 0 && bearbeite !== 'neu' && (
        <p className="text-sm text-gray-500">Keine Gegenleistungen erfasst.</p>
      )}

      <ul className="divide-y divide-gray-200">
        {gegenleistungen.map((g) =>
          bearbeite === g.id ? (
            <li key={g.id} className="py-2">
              <GegenleistungFormular
                vertragId={vertragId}
                gegenleistung={g}
                fertig={() => {
                  setBearbeite(null)
                  geaendert()
                }}
              />
            </li>
          ) : (
            <li key={g.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm">
              <label className="flex cursor-pointer items-center gap-2" title="Eingegangen?">
                <input type="checkbox" checked={g.eingegangen} onChange={() => eingangUmschalten(g)} />
                <span className={g.eingegangen ? 'text-gray-400 line-through' : 'font-semibold'}>{g.was}</span>
              </label>
              <span className="text-gray-600">{euro(g.betrag)}</span>
              <span
                className={`ml-auto ${
                  !g.eingegangen && g.faellig_am && g.faellig_am < heute ? 'font-semibold text-red-600' : 'text-gray-600'
                }`}
              >
                {g.faellig_am ? `fällig ${datum(g.faellig_am)}` : ''}
              </span>
              {bearbeite === null && (
                <button onClick={() => setBearbeite(g.id)} className="text-gray-500 hover:text-gray-900">
                  Bearbeiten
                </button>
              )}
              {g.notizen && <p className="w-full text-xs text-gray-500">{g.notizen}</p>}
            </li>
          ),
        )}
      </ul>

      {bearbeite === 'neu' && (
        <GegenleistungFormular
          vertragId={vertragId}
          fertig={() => {
            setBearbeite(null)
            geaendert()
          }}
        />
      )}
    </div>
  )
}

function GegenleistungFormular({
  vertragId,
  gegenleistung,
  fertig,
}: {
  vertragId: string
  gegenleistung?: GegenleistungSponsor
  fertig: () => void
}) {
  const [was, setWas] = useState(gegenleistung?.was ?? '')
  const [betrag, setBetrag] = useState(gegenleistung?.betrag?.toString() ?? '')
  const [faellig, setFaellig] = useState(gegenleistung?.faellig_am ?? '')
  const [eingegangen, setEingegangen] = useState(gegenleistung?.eingegangen ?? false)
  const [notizen, setNotizen] = useState(gegenleistung?.notizen ?? '')
  const [fehler, setFehler] = useState<string | null>(null)

  async function speichern(e: FormEvent) {
    e.preventDefault()
    const zahl = zahlAusEingabe(betrag)
    if (zahl !== null && Number.isNaN(zahl)) return setFehler('Betrag ist keine gültige Zahl.')
    const werte = {
      vertrag_id: vertragId,
      was: was.trim(),
      betrag: zahl,
      faellig_am: leerZuNull(faellig),
      eingegangen,
      notizen: leerZuNull(notizen),
    }
    const { error } = gegenleistung
      ? await supabase.from('gegenleistung_sponsor').update(werte).eq('id', gegenleistung.id)
      : await supabase.from('gegenleistung_sponsor').insert(werte)
    if (error) setFehler(error.message)
    else fertig()
  }

  async function loeschen() {
    if (!gegenleistung || !confirm(`„${gegenleistung.was}“ löschen?`)) return
    const { error } = await supabase.from('gegenleistung_sponsor').delete().eq('id', gegenleistung.id)
    if (error) setFehler(error.message)
    else fertig()
  }

  return (
    <form onSubmit={speichern} className="mt-2 space-y-3 rounded border border-gray-200 bg-white p-3">
      <Fehler text={fehler} />
      <div className="grid gap-3 sm:grid-cols-3">
        <Feld label="Was *">
          <input
            required
            placeholder="z. B. 1. Rate, Fahrzeug, Material"
            value={was}
            onChange={(e) => setWas(e.target.value)}
            className={eingabe}
          />
        </Feld>
        <Feld label="Betrag / Wert (€)">
          <input inputMode="decimal" value={betrag} onChange={(e) => setBetrag(e.target.value)} className={eingabe} />
        </Feld>
        <Feld label="Fällig am">
          <input type="date" value={faellig} onChange={(e) => setFaellig(e.target.value)} className={eingabe} />
        </Feld>
      </div>
      <Feld label="Notizen">
        <input value={notizen} onChange={(e) => setNotizen(e.target.value)} className={eingabe} />
      </Feld>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={eingegangen} onChange={(e) => setEingegangen(e.target.checked)} />
        Eingegangen
      </label>
      <div className="flex flex-wrap gap-2">
        <button type="submit" className={knopfPrimaer}>
          Speichern
        </button>
        <button type="button" onClick={fertig} className={knopfSekundaer}>
          Abbrechen
        </button>
        {gegenleistung && (
          <button type="button" onClick={loeschen} className="ml-auto text-sm text-red-700">
            Löschen
          </button>
        )}
      </div>
    </form>
  )
}
