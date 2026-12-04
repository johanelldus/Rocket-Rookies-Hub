import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { istNotfallkontakt, type Athlet, type AthletKontakt } from '../../lib/typen'
import { jahrgang } from '../../lib/athleten'
import { datumFuerDatei, herunterladen, zuCsv } from '../../lib/export'
import { eingabe, Fehler, Feld, Karte, knopfPrimaer, knopfSekundaer } from '../../components/Formular'
import wortmarkeSchwarz from '../../assets/marke/wortmarke-schwarz.png'

type AthletMitKontakten = Athlet & { athlet_kontakt: AthletKontakt[] }

/** Eine Zeile der Teilnehmerliste – bewusst nur die nötigsten Daten */
type Teilnehmer = {
  id: string
  name: string
  jahrgang: string
  notfallkontakt: string
  notfalltelefon: string
  bekleidung: string
  rennanzug: string
}

function zuTeilnehmer(a: AthletMitKontakten): Teilnehmer {
  const notfall = a.athlet_kontakt.filter(istNotfallkontakt)
  return {
    id: a.id,
    name: `${a.nachname}, ${a.vorname}`,
    jahrgang: String(jahrgang(a.geburtsdatum) ?? ''),
    notfallkontakt: notfall.map((k) => k.name).join(' / '),
    notfalltelefon: notfall.map((k) => k.telefon ?? '').join(' / '),
    bekleidung: a.groesse_bekleidung ?? '',
    rennanzug: a.groesse_rennanzug ?? '',
  }
}

/**
 * Teilnehmerliste für Lehrgänge.
 * PDF: Über "Drucken" → "Als PDF speichern". Beim Drucken werden Menü und Bedienelemente ausgeblendet.
 */
export function Lehrgangsliste() {
  const [athleten, setAthleten] = useState<AthletMitKontakten[]>([])
  const [ausgewaehlt, setAusgewaehlt] = useState<Set<string>>(new Set())
  const [titel, setTitel] = useState('')
  const [gruppe, setGruppe] = useState('')
  const [fehler, setFehler] = useState<string | null>(null)

  useEffect(() => {
    supabase
      .from('athlet')
      .select('*, athlet_kontakt(*)')
      .eq('aktiv', true)
      .order('nachname')
      .order('vorname')
      .then(({ data, error }) => {
        if (error) return setFehler(error.message)
        const liste = data as AthletMitKontakten[]
        setAthleten(liste)
        setAusgewaehlt(new Set(liste.map((a) => a.id))) // Standard: alle aktiven
      })
  }, [])

  const gruppen = useMemo(
    () => [...new Set(athleten.map((a) => a.trainingsgruppe).filter((g): g is string => !!g))].sort(),
    [athleten],
  )

  const sichtbar = athleten.filter((a) => !gruppe || a.trainingsgruppe === gruppe)
  const teilnehmer = sichtbar.filter((a) => ausgewaehlt.has(a.id)).map(zuTeilnehmer)

  function umschalten(id: string) {
    setAusgewaehlt((alt) => {
      const neu = new Set(alt)
      if (neu.has(id)) neu.delete(id)
      else neu.add(id)
      return neu
    })
  }

  function alleSetzen(an: boolean) {
    setAusgewaehlt((alt) => {
      const neu = new Set(alt)
      for (const a of sichtbar) {
        if (an) neu.add(a.id)
        else neu.delete(a.id)
      }
      return neu
    })
  }

  function csv() {
    const zeilen = teilnehmer.map((t) => ({
      Name: t.name,
      Jahrgang: t.jahrgang,
      Notfallkontakt: t.notfallkontakt,
      'Telefon Notfall': t.notfalltelefon,
      'Größe Bekleidung': t.bekleidung,
      'Größe Rennanzug': t.rennanzug,
    }))
    const name = (titel || 'lehrgang').replace(/[^a-zA-Z0-9äöüÄÖÜß_-]+/g, '-')
    herunterladen(`${name}-${datumFuerDatei()}.csv`, zuCsv(zeilen), 'text/csv;charset=utf-8')
  }

  return (
    <div className="space-y-4">
      {/* ---------- Bedienung (wird beim Drucken ausgeblendet) ---------- */}
      <div className="space-y-4 print:hidden">
        <h1 className="text-3xl">Lehrgangsliste</h1>
        <Fehler text={fehler} />

        <Karte>
          <div className="grid gap-4 sm:grid-cols-2">
            <Feld label="Titel (erscheint auf dem PDF)">
              <input
                placeholder="z. B. Lehrgang Ruhpolding, 12.–16.01."
                value={titel}
                onChange={(e) => setTitel(e.target.value)}
                className={eingabe}
              />
            </Feld>
            <Feld label="Trainingsgruppe">
              <select value={gruppe} onChange={(e) => setGruppe(e.target.value)} className={eingabe}>
                <option value="">Alle</option>
                {gruppen.map((g) => (
                  <option key={g}>{g}</option>
                ))}
              </select>
            </Feld>
          </div>
        </Karte>

        <Karte
          titel={`Teilnehmer (${teilnehmer.length})`}
          aktion={
            <div className="flex gap-3 text-sm">
              <button onClick={() => alleSetzen(true)} className="text-tuerkis-dunkel">
                alle
              </button>
              <button onClick={() => alleSetzen(false)} className="text-gray-500">
                keine
              </button>
            </div>
          }
        >
          <ul className="grid gap-1 sm:grid-cols-2">
            {sichtbar.map((a) => (
              <li key={a.id}>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={ausgewaehlt.has(a.id)} onChange={() => umschalten(a.id)} />
                  {a.nachname}, {a.vorname}
                </label>
              </li>
            ))}
          </ul>
        </Karte>

        <div className="flex flex-wrap gap-2">
          <button onClick={csv} disabled={teilnehmer.length === 0} className={knopfPrimaer}>
            CSV herunterladen
          </button>
          <button onClick={() => window.print()} disabled={teilnehmer.length === 0} className={knopfSekundaer}>
            Drucken / als PDF speichern
          </button>
        </div>
        <p className="kicker pt-2">Vorschau</p>
      </div>

      {/* ---------- Druckansicht / Vorschau ---------- */}
      <div className="rounded-lg bg-white p-4 shadow-sm print:p-0 print:shadow-none">
        <div className="mb-3 flex items-end justify-between gap-4 border-b-4 border-tuerkis pb-2">
          <div>
            <img src={wortmarkeSchwarz} alt="Rocket Rookies" className="mb-2 h-6 w-auto" />
            <p className="kicker">Teilnehmerliste</p>
            <h2 className="text-2xl text-schwarz">{titel || 'Lehrgang'}</h2>
          </div>
          <p className="text-xs text-gray-500">
            {teilnehmer.length} Teilnehmer · Stand {new Date().toLocaleDateString('de-DE')}
          </p>
        </div>
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-gray-300 text-xs uppercase text-gray-500">
              <th className="py-1.5 pr-2">#</th>
              <th className="py-1.5 pr-2">Name</th>
              <th className="py-1.5 pr-2">Jg.</th>
              <th className="py-1.5 pr-2">Notfallkontakt</th>
              <th className="py-1.5 pr-2">Telefon</th>
              <th className="py-1.5 pr-2">Bekl.</th>
              <th className="py-1.5">Rennanzug</th>
            </tr>
          </thead>
          <tbody>
            {teilnehmer.map((t, i) => (
              <tr key={t.id} className="break-inside-avoid border-b border-gray-100">
                <td className="py-1.5 pr-2 text-gray-400">{i + 1}</td>
                <td className="py-1.5 pr-2 font-semibold">{t.name}</td>
                <td className="py-1.5 pr-2">{t.jahrgang}</td>
                <td className={`py-1.5 pr-2 ${t.notfallkontakt ? '' : 'text-red-600'}`}>
                  {t.notfallkontakt || 'fehlt!'}
                </td>
                <td className="py-1.5 pr-2 whitespace-nowrap">{t.notfalltelefon}</td>
                <td className="py-1.5 pr-2">{t.bekleidung}</td>
                <td className="py-1.5">{t.rennanzug}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-4 text-[10px] text-gray-400">Vertraulich – enthält Kontaktdaten Minderjähriger. Nach dem Lehrgang vernichten.</p>
      </div>
    </div>
  )
}
