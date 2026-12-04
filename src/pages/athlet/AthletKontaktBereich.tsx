import { useState, type FormEvent } from 'react'
import { supabase } from '../../lib/supabase'
import { ATHLET_KONTAKT_TYPEN, type AthletKontakt, type AthletKontaktTyp } from '../../lib/typen'
import { leerZuNull } from '../../lib/format'
import { eingabe, Feld, Fehler, knopfPrimaer, knopfSekundaer } from '../../components/Formular'

type Props = {
  athletId: string
  kontakte: AthletKontakt[]
  geaendert: () => void
}

/** Kontakte eines Athleten. Notfallkontakt: nur Name + Telefon (Datensparsamkeit). */
export function AthletKontaktBereich({ athletId, kontakte, geaendert }: Props) {
  const [bearbeite, setBearbeite] = useState<string | null>(null)

  return (
    <div className="space-y-3">
      {kontakte.length === 0 && bearbeite !== 'neu' && <p className="text-sm text-gray-500">Noch keine Kontakte.</p>}

      <ul className="divide-y divide-gray-100">
        {kontakte.map((k) =>
          bearbeite === k.id ? (
            <li key={k.id} className="py-3">
              <KontaktFormular
                athletId={athletId}
                kontakt={k}
                fertig={() => {
                  setBearbeite(null)
                  geaendert()
                }}
              />
            </li>
          ) : (
            <li key={k.id} className="flex items-start justify-between gap-2 py-3 text-sm">
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase text-gray-500">
                  {k.typ}
                  {k.ist_notfallkontakt && <span className="text-red-700"> + Notfallkontakt</span>}
                </p>
                <p className="font-semibold">{k.name}</p>
                {k.telefon && (
                  <a href={`tel:${k.telefon}`} className="block text-lila underline">
                    {k.telefon}
                  </a>
                )}
                {k.email && (
                  <a href={`mailto:${k.email}`} className="block truncate text-lila underline">
                    {k.email}
                  </a>
                )}
              </div>
              {bearbeite === null && (
                <button onClick={() => setBearbeite(k.id)} className="text-gray-500 hover:text-gray-900">
                  Bearbeiten
                </button>
              )}
            </li>
          ),
        )}
      </ul>

      {bearbeite === 'neu' ? (
        <KontaktFormular
          athletId={athletId}
          fertig={() => {
            setBearbeite(null)
            geaendert()
          }}
        />
      ) : (
        bearbeite === null && (
          <button onClick={() => setBearbeite('neu')} className="text-sm font-semibold text-tuerkis-dunkel">
            + Kontakt
          </button>
        )
      )}
    </div>
  )
}

function KontaktFormular({
  athletId,
  kontakt,
  fertig,
}: {
  athletId: string
  kontakt?: AthletKontakt
  fertig: () => void
}) {
  const [typ, setTyp] = useState<AthletKontaktTyp>(kontakt?.typ ?? 'Erziehungsberechtigte/r')
  const [name, setName] = useState(kontakt?.name ?? '')
  const [telefon, setTelefon] = useState(kontakt?.telefon ?? '')
  const [email, setEmail] = useState(kontakt?.email ?? '')
  const [auchNotfall, setAuchNotfall] = useState(kontakt?.ist_notfallkontakt ?? false)
  const [fehler, setFehler] = useState<string | null>(null)
  const istNotfall = typ === 'Notfallkontakt'
  const istErziehungsberechtigt = typ === 'Erziehungsberechtigte/r'
  // Telefon ist Pflicht, sobald die Person im Notfall angerufen werden soll
  const telefonPflicht = istNotfall || (istErziehungsberechtigt && auchNotfall)

  async function speichern(e: FormEvent) {
    e.preventDefault()
    const werte = {
      athlet_id: athletId,
      typ,
      name: name.trim(),
      telefon: leerZuNull(telefon),
      email: istNotfall ? null : leerZuNull(email), // Notfallkontakt ohne E-Mail
      ist_notfallkontakt: istErziehungsberechtigt && auchNotfall, // Häkchen nur bei Erziehungsberechtigten
    }
    const { error } = kontakt
      ? await supabase.from('athlet_kontakt').update(werte).eq('id', kontakt.id)
      : await supabase.from('athlet_kontakt').insert(werte)
    if (error) setFehler(error.message)
    else fertig()
  }

  async function loeschen() {
    if (!kontakt || !confirm(`Kontakt „${kontakt.name}“ löschen?`)) return
    const { error } = await supabase.from('athlet_kontakt').delete().eq('id', kontakt.id)
    if (error) setFehler(error.message)
    else fertig()
  }

  return (
    <form onSubmit={speichern} className="space-y-3 rounded bg-gray-50 p-3">
      <Fehler text={fehler} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Feld label="Art">
          <select value={typ} onChange={(e) => setTyp(e.target.value as AthletKontaktTyp)} className={eingabe}>
            {ATHLET_KONTAKT_TYPEN.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </Feld>
        <Feld label="Name *">
          <input required value={name} onChange={(e) => setName(e.target.value)} className={eingabe} />
        </Feld>
        <Feld label={telefonPflicht ? 'Telefon *' : 'Telefon'}>
          <input
            type="tel"
            required={telefonPflicht}
            value={telefon}
            onChange={(e) => setTelefon(e.target.value)}
            className={eingabe}
          />
        </Feld>
        {!istNotfall && (
          <Feld label="E-Mail">
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={eingabe} />
          </Feld>
        )}
      </div>
      {istErziehungsberechtigt && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={auchNotfall} onChange={(e) => setAuchNotfall(e.target.checked)} />
          Ist auch Notfallkontakt
        </label>
      )}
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
