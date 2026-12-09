import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import type { KanalMonat } from '../../lib/typen'
import { leerZuNull } from '../../lib/format'
import { eingabeZuWert, kanalNach, monatName, monatPlus, wertText, wertZuEingabe } from '../../lib/kanaele'
import { eingabe, Feld, Fehler, Karte, knopfGefahr, knopfPrimaer, knopfSekundaer } from '../../components/Formular'

/** Monat eintragen/bearbeiten: /kanaele/:kanal/:monat (monat = "2026-11") */
export function KanalMonatFormular() {
  const params = useParams()
  const navigate = useNavigate()
  const kanal = kanalNach(params.kanal)
  const monatGueltig = /^\d{4}-(0[1-9]|1[0-2])$/.test(params.monat ?? '')
  const monat = `${params.monat}-01`
  const zurueck = `/kanaele?kanal=${encodeURIComponent(kanal.name)}`

  const [vorhanden, setVorhanden] = useState<KanalMonat | null>(null)
  const [vormonat, setVormonat] = useState<KanalMonat | null>(null)
  const [texte, setTexte] = useState<Record<string, string>>({})
  const [notizen, setNotizen] = useState('')
  const [laedt, setLaedt] = useState(true)
  const [speichert, setSpeichert] = useState(false)
  const [fehler, setFehler] = useState<string | null>(null)

  useEffect(() => {
    if (!monatGueltig) return
    // Diesen Monat und den Vormonat laden (Vormonat als Orientierung beim Eintragen)
    supabase
      .from('kanal_monat')
      .select('*')
      .eq('kanal', kanal.name)
      .in('monat', [monat, monatPlus(monat, -1)])
      .then(({ data, error }) => {
        if (error) setFehler(error.message)
        const liste = (data as KanalMonat[]) ?? []
        const dieser = liste.find((e) => e.monat === monat) ?? null
        setVorhanden(dieser)
        setVormonat(liste.find((e) => e.monat !== monat) ?? null)
        setTexte(
          Object.fromEntries(
            kanal.kennzahlen.map((k) => [k.schluessel, wertZuEingabe(k, dieser?.werte[k.schluessel])]),
          ),
        )
        setNotizen(dieser?.notizen ?? '')
        setLaedt(false)
      })
  }, [kanal, monat, monatGueltig])

  async function speichern(e: FormEvent) {
    e.preventDefault()
    setFehler(null)

    // Eingaben prüfen und umwandeln
    const werte: Record<string, number | string> = {}
    for (const k of kanal.kennzahlen) {
      const wert = eingabeZuWert(k, texte[k.schluessel] ?? '')
      if (typeof wert === 'number' && (Number.isNaN(wert) || (wert < 0 && !k.negativErlaubt)))
        return setFehler(`„${k.label}“ ist keine gültige Zahl.`)
      if (wert != null) werte[k.schluessel] = wert
    }

    setSpeichert(true)
    const daten = { kanal: kanal.name, monat, werte, notizen: leerZuNull(notizen) }
    const { error } = vorhanden
      ? await supabase.from('kanal_monat').update(daten).eq('id', vorhanden.id)
      : await supabase.from('kanal_monat').insert(daten)
    setSpeichert(false)
    if (error) return setFehler(error.message)
    navigate(zurueck)
  }

  async function loeschen() {
    if (!vorhanden || !confirm(`Auswertung ${monatName(monat)} (${kanal.name}) löschen?`)) return
    const { error } = await supabase.from('kanal_monat').delete().eq('id', vorhanden.id)
    if (error) return setFehler(error.message)
    navigate(zurueck)
  }

  if (!monatGueltig) return <Fehler text="Ungültiger Monat in der Adresse." />

  return (
    <form onSubmit={speichern} className="space-y-6">
      <div>
        <p className="kicker">Social &amp; Web · {kanal.name}</p>
        <h1 className="text-3xl">{monatName(monat)}</h1>
        <p className="text-sm text-gray-500">Zahlen aus: {kanal.quelle}</p>
      </div>

      <Fehler text={fehler} />

      {laedt ? (
        <p className="text-gray-500">Lädt …</p>
      ) : (
        <>
          <Karte titel="Kennzahlen">
            <div className="grid gap-4 sm:grid-cols-2">
              {kanal.kennzahlen.map((k) => (
                <Feld key={k.schluessel} label={k.label} breit={k.art === 'text'}>
                  <input
                    value={texte[k.schluessel] ?? ''}
                    onChange={(e) => setTexte((t) => ({ ...t, [k.schluessel]: e.target.value }))}
                    inputMode={k.art === 'zahl' ? 'numeric' : k.art === 'dauer' ? 'text' : undefined}
                    placeholder={k.art === 'dauer' ? 'm:ss' : undefined}
                    className={eingabe}
                  />
                  <span className="mt-0.5 block text-xs text-gray-500">
                    {k.hilfe}
                    {k.hilfe && vormonat && ' · '}
                    {vormonat && `Vormonat: ${wertText(k, vormonat.werte[k.schluessel])}`}
                  </span>
                </Feld>
              ))}
            </div>
          </Karte>

          <Karte titel="Notizen">
            <textarea
              value={notizen}
              onChange={(e) => setNotizen(e.target.value)}
              rows={3}
              placeholder="z. B. Top-Beitrag des Monats, Kampagne, Besonderheiten"
              className={eingabe}
            />
          </Karte>

          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={speichert} className={knopfPrimaer}>
              {speichert ? 'Speichert …' : 'Speichern'}
            </button>
            <Link to={zurueck} className={knopfSekundaer}>
              Abbrechen
            </Link>
            {vorhanden && (
              <button type="button" onClick={loeschen} className={`${knopfGefahr} ml-auto`}>
                Löschen
              </button>
            )}
          </div>
        </>
      )}
    </form>
  )
}
