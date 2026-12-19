import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import type { Athlet, AthletKontakt } from '../../lib/typen'
import { datum } from '../../lib/format'
import { dateiLoeschen } from '../../lib/dateien'
import { alter, jahrgang, vollstaendigkeit } from '../../lib/athleten'
import { Fehler, Karte, knopfGefahr, knopfSekundaer } from '../../components/Formular'
import { AmpelPunkt } from '../../components/AmpelPunkt'
import { Foto } from '../../components/Foto'
import { AthletKontaktBereich } from './AthletKontaktBereich'
import { AthletWettkaempfe } from './AthletWettkaempfe'

const REITER = ['Stammdaten', 'Organisatorisches', 'Kontakte', 'Notizen', 'Wettkämpfe'] as const
type Reiter = (typeof REITER)[number]

/** Zeile "Bezeichnung: Wert" in den Reitern */
function Angabe({ label, children }: { label: string; children: ReactNode }) {
  const leer = children === null || children === undefined || children === ''
  return (
    <div className="grid grid-cols-[10rem_1fr] gap-2 py-1.5 text-sm">
      <dt className="text-gray-500">{label}</dt>
      <dd className={leer ? 'text-gray-300' : ''}>{leer ? '–' : children}</dd>
    </div>
  )
}

export function AthletProfil() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [athlet, setAthlet] = useState<Athlet | null>(null)
  const [kontakte, setKontakte] = useState<AthletKontakt[]>([])
  // Reiter kann per Link vorgewählt werden, z. B. ?reiter=Wettkämpfe
  const [suche] = useSearchParams()
  const vorwahl = suche.get('reiter') as Reiter | null
  const [reiter, setReiter] = useState<Reiter>(vorwahl && REITER.includes(vorwahl) ? vorwahl : 'Stammdaten')
  const [fehler, setFehler] = useState<string | null>(null)

  const laden = useCallback(async () => {
    const [a, k] = await Promise.all([
      supabase.from('athlet').select('*').eq('id', id).single(),
      supabase.from('athlet_kontakt').select('*').eq('athlet_id', id).order('typ').order('name'),
    ])
    const err = a.error ?? k.error
    if (err) return setFehler(err.message)
    setAthlet(a.data as Athlet)
    setKontakte(k.data as AthletKontakt[])
  }, [id])

  useEffect(() => {
    laden()
  }, [laden])

  async function loeschen() {
    if (!athlet) return
    if (
      !confirm(
        `${athlet.vorname} ${athlet.nachname} mit allen Kontakten endgültig löschen?\n\nTipp: Statt löschen kannst du das Profil auch auf „inaktiv“ setzen.`,
      )
    )
      return
    const { error } = await supabase.from('athlet').delete().eq('id', athlet.id)
    if (error) return setFehler(error.message)
    await dateiLoeschen('athleten-fotos', athlet.foto_pfad)
    navigate('/athleten')
  }

  if (fehler) return <Fehler text={fehler} />
  if (!athlet) return <p className="text-gray-500">Lädt …</p>

  const v = vollstaendigkeit(athlet, kontakte)
  const name = `${athlet.vorname} ${athlet.nachname}`

  return (
    <div className="space-y-4">
      <Link to="/athleten" className="text-sm text-gray-500 hover:text-gray-900">
        ← Kader
      </Link>

      {/* Kopf */}
      <Karte>
        <div className="flex flex-wrap items-start gap-4">
          <Foto pfad={athlet.foto_pfad} name={name} groesse="h-20 w-20" />
          <div className="min-w-0 flex-1">
            <h1 className="text-3xl">{name}</h1>
            <p className="text-sm text-gray-600">
              {[
                athlet.geburtsdatum && `Jg. ${jahrgang(athlet.geburtsdatum)} (${alter(athlet.geburtsdatum)} J.)`,
                athlet.trainingsgruppe,
                athlet.kaderstatus,
                !athlet.aktiv && 'inaktiv',
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
            <div className="mt-2">
              <AmpelPunkt ampel={v.ampel} mitText />
            </div>
          </div>
          <Link to={`/athleten/${athlet.id}/bearbeiten`} className={knopfSekundaer}>
            Bearbeiten
          </Link>
        </div>

        {/* Was fehlt? */}
        {(v.kritisch.length > 0 || v.fehlend.length > 0) && (
          <div className="mt-3 space-y-1 text-sm">
            {v.kritisch.length > 0 && (
              <p className="text-red-700">
                <strong>Wichtig:</strong> {v.kritisch.join(', ')}
              </p>
            )}
            {v.fehlend.length > 0 && <p className="text-amber-700">Fehlt noch: {v.fehlend.join(', ')}</p>}
          </div>
        )}
      </Karte>

      {/* Reiter */}
      <div className="flex gap-1 overflow-x-auto border-b border-gray-200">
        {REITER.map((r) => (
          <button
            key={r}
            onClick={() => setReiter(r)}
            className={`whitespace-nowrap border-b-4 px-3 py-2 text-sm font-semibold uppercase tracking-wide ${
              reiter === r ? 'border-tuerkis text-lila' : 'border-transparent text-gray-500 hover:text-gray-900'
            }`}
          >
            {r}
            {r === 'Kontakte' && ` (${kontakte.length})`}
          </button>
        ))}
      </div>

      {reiter === 'Wettkämpfe' && <AthletWettkaempfe athletId={athlet.id} />}

      {reiter !== 'Wettkämpfe' && (
        <Karte>
          {reiter === 'Stammdaten' && (
            <dl className="divide-y divide-gray-100">
              <Angabe label="Vorname">{athlet.vorname}</Angabe>
              <Angabe label="Nachname">{athlet.nachname}</Angabe>
              <Angabe label="Geburtsdatum">{athlet.geburtsdatum && datum(athlet.geburtsdatum)}</Angabe>
              <Angabe label="Geschlecht">
                {athlet.geschlecht === 'w' ? 'weiblich' : athlet.geschlecht === 'm' ? 'männlich' : null}
              </Angabe>
              <Angabe label="Verein">{athlet.verein}</Angabe>
              <Angabe label="Schule / Ausbildung">{athlet.schule_ausbildung}</Angabe>
              <Angabe label="Trainingsgruppe">{athlet.trainingsgruppe}</Angabe>
              <Angabe label="Kaderstatus">{athlet.kaderstatus}</Angabe>
              <Angabe label="Disziplin">{athlet.disziplin}</Angabe>
              <Angabe label="Schießhand">{athlet.schiesshand}</Angabe>
              <Angabe label="Status">{athlet.aktiv ? 'aktiv' : 'inaktiv'}</Angabe>
            </dl>
          )}

          {reiter === 'Organisatorisches' && (
            <dl className="divide-y divide-gray-100">
              <Angabe label="Größe Bekleidung">{athlet.groesse_bekleidung}</Angabe>
              <Angabe label="Größe Rennanzug">{athlet.groesse_rennanzug}</Angabe>
              <Angabe label="Bildrechte">
                {athlet.bildrechte_einwilligung
                  ? `Einwilligung liegt vor${athlet.bildrechte_datum ? ` (vom ${datum(athlet.bildrechte_datum)})` : ''}`
                  : 'keine Einwilligung'}
              </Angabe>
            </dl>
          )}

          {reiter === 'Kontakte' && <AthletKontaktBereich athletId={athlet.id} kontakte={kontakte} geaendert={laden} />}

          {reiter === 'Notizen' &&
            (athlet.notizen ? (
              <p className="whitespace-pre-wrap text-sm">{athlet.notizen}</p>
            ) : (
              <p className="text-sm text-gray-500">Keine Notizen. Über „Bearbeiten“ ergänzen.</p>
            ))}
        </Karte>
      )}

      <div className="pt-4">
        <button onClick={loeschen} className={knopfGefahr}>
          Profil löschen
        </button>
      </div>
    </div>
  )
}
