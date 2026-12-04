import { useState, type FormEvent } from 'react'
import { supabase } from '../../lib/supabase'
import type { PartnerKontakt } from '../../lib/typen'
import { leerZuNull } from '../../lib/format'
import { eingabe, Feld, Fehler, Karte, knopfPrimaer, knopfSekundaer } from '../../components/Formular'

type Props = {
  partnerId: string
  kontakte: PartnerKontakt[]
  /** Wird nach jeder Änderung aufgerufen, damit die Seite neu lädt */
  geaendert: () => void
}

/** Liste der Ansprechpartner mit Anlegen/Bearbeiten/Löschen direkt auf der Detailseite */
export function KontaktBereich({ partnerId, kontakte, geaendert }: Props) {
  // null = kein Formular offen, 'neu' = neuer Kontakt, sonst ID des bearbeiteten Kontakts
  const [bearbeite, setBearbeite] = useState<string | null>(null)

  return (
    <Karte
      titel="Ansprechpartner"
      aktion={
        bearbeite === null && (
          <button onClick={() => setBearbeite('neu')} className="text-sm font-semibold text-tuerkis-dunkel">
            + Kontakt
          </button>
        )
      }
    >
      {kontakte.length === 0 && bearbeite !== 'neu' && <p className="text-sm text-gray-500">Noch keine Kontakte.</p>}

      <ul className="divide-y divide-gray-100">
        {kontakte.map((k) =>
          bearbeite === k.id ? (
            <li key={k.id} className="py-3">
              <KontaktFormular
                partnerId={partnerId}
                kontakt={k}
                fertig={() => {
                  setBearbeite(null)
                  geaendert()
                }}
              />
            </li>
          ) : (
            <li key={k.id} className="flex items-start justify-between gap-2 py-3">
              <div className="min-w-0 text-sm">
                <p className="font-semibold">
                  {k.name}
                  {k.ist_hauptkontakt && (
                    <span className="ml-2 rounded-full bg-tuerkis/15 px-2 py-0.5 text-xs text-tuerkis-dunkel">
                      Hauptkontakt
                    </span>
                  )}
                </p>
                {k.rolle && <p className="text-gray-500">{k.rolle}</p>}
                {k.email && (
                  <a href={`mailto:${k.email}`} className="block truncate text-lila underline">
                    {k.email}
                  </a>
                )}
                {k.telefon && (
                  <a href={`tel:${k.telefon}`} className="block text-lila underline">
                    {k.telefon}
                  </a>
                )}
              </div>
              {bearbeite === null && (
                <button onClick={() => setBearbeite(k.id)} className="text-sm text-gray-500 hover:text-gray-900">
                  Bearbeiten
                </button>
              )}
            </li>
          ),
        )}
      </ul>

      {bearbeite === 'neu' && (
        <KontaktFormular
          partnerId={partnerId}
          fertig={() => {
            setBearbeite(null)
            geaendert()
          }}
        />
      )}
    </Karte>
  )
}

function KontaktFormular({
  partnerId,
  kontakt,
  fertig,
}: {
  partnerId: string
  kontakt?: PartnerKontakt
  fertig: () => void
}) {
  const [name, setName] = useState(kontakt?.name ?? '')
  const [rolle, setRolle] = useState(kontakt?.rolle ?? '')
  const [email, setEmail] = useState(kontakt?.email ?? '')
  const [telefon, setTelefon] = useState(kontakt?.telefon ?? '')
  const [hauptkontakt, setHauptkontakt] = useState(kontakt?.ist_hauptkontakt ?? false)
  const [fehler, setFehler] = useState<string | null>(null)

  async function speichern(e: FormEvent) {
    e.preventDefault()
    setFehler(null)
    // Es gibt nur einen Hauptkontakt pro Partner: andere zurücksetzen
    if (hauptkontakt) {
      await supabase.from('partner_kontakt').update({ ist_hauptkontakt: false }).eq('partner_id', partnerId)
    }
    const werte = {
      partner_id: partnerId,
      name: name.trim(),
      rolle: leerZuNull(rolle),
      email: leerZuNull(email),
      telefon: leerZuNull(telefon),
      ist_hauptkontakt: hauptkontakt,
    }
    const { error } = kontakt
      ? await supabase.from('partner_kontakt').update(werte).eq('id', kontakt.id)
      : await supabase.from('partner_kontakt').insert(werte)
    if (error) setFehler(error.message)
    else fertig()
  }

  async function loeschen() {
    if (!kontakt || !confirm(`Kontakt „${kontakt.name}“ löschen?`)) return
    const { error } = await supabase.from('partner_kontakt').delete().eq('id', kontakt.id)
    if (error) setFehler(error.message)
    else fertig()
  }

  return (
    <form onSubmit={speichern} className="space-y-3 rounded bg-gray-50 p-3">
      <Fehler text={fehler} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Feld label="Name *">
          <input required value={name} onChange={(e) => setName(e.target.value)} className={eingabe} />
        </Feld>
        <Feld label="Rolle">
          <input value={rolle} onChange={(e) => setRolle(e.target.value)} className={eingabe} />
        </Feld>
        <Feld label="E-Mail">
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={eingabe} />
        </Feld>
        <Feld label="Telefon">
          <input type="tel" value={telefon} onChange={(e) => setTelefon(e.target.value)} className={eingabe} />
        </Feld>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={hauptkontakt} onChange={(e) => setHauptkontakt(e.target.checked)} />
        Hauptkontakt
      </label>
      <div className="flex flex-wrap gap-2">
        <button type="submit" className={knopfPrimaer}>
          Speichern
        </button>
        <button type="button" onClick={fertig} className={knopfSekundaer}>
          Abbrechen
        </button>
        {kontakt && (
          <button type="button" onClick={loeschen} className="ml-auto text-sm text-red-700">
            Löschen
          </button>
        )}
      </div>
    </form>
  )
}
