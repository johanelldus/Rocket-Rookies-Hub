import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { istNotfallkontakt, type Athlet, type AthletKontaktTyp, type LeistungStatus } from '../lib/typen'
import { datum, euro, tageAddieren, tageZwischen } from '../lib/format'
import { erfuellungsquote, heuteIso } from '../lib/leistungen'
import { aktuelleSaison, beruehrtSaison } from '../lib/saison'
import { vollstaendigkeit, type Ampel } from '../lib/athleten'
import { Fehler, Karte } from '../components/Formular'
import { LeistungListe, type LeistungMitPartner } from '../components/LeistungListe'
import { AmpelPunkt } from '../components/AmpelPunkt'

// ---------- Zeitfenster (hier anpassen) ----------
const LEISTUNGEN_TAGE = 14
const FRISTEN_TAGE = 90

type Frist = {
  datum: string
  art: string
  titel: string
  partner_id: string | null
  athlet_id: string | null
  bezug_id: string
}

type VertragKurz = {
  beginn: string | null
  ende: string | null
  volumen_geld: number | null
  leistung: { status: LeistungStatus }[]
}

type AthletMitKontakten = Athlet & {
  athlet_kontakt: { typ: AthletKontaktTyp; ist_notfallkontakt: boolean }[]
}

/** Farbe nach Dringlichkeit: ≤ 30 Tage rot, ≤ 60 gelb, sonst türkis */
function dringlichkeit(tage: number) {
  if (tage <= 30) return 'border-l-red-500'
  if (tage <= 60) return 'border-l-amber-400'
  return 'border-l-tuerkis'
}

function Kennzahl({ titel, wert, unter }: { titel: string; wert: ReactNode; unter?: ReactNode }) {
  return (
    <div className="rounded-lg border-t-4 border-lila bg-white p-4 shadow-sm">
      <p className="text-xs font-bold uppercase tracking-widest text-gray-500">{titel}</p>
      <p className="mt-1 text-4xl font-bold text-schwarz">{wert}</p>
      {unter && <p className="mt-0.5 text-xs text-gray-500">{unter}</p>}
    </div>
  )
}

export function Start() {
  const heute = heuteIso()
  const saison = aktuelleSaison(heute)

  const [leistungen, setLeistungen] = useState<LeistungMitPartner[]>([])
  const [fristen, setFristen] = useState<Frist[]>([])
  const [athleten, setAthleten] = useState<AthletMitKontakten[]>([])
  const [vertraege, setVertraege] = useState<VertragKurz[]>([])
  const [aktivePartner, setAktivePartner] = useState<number | null>(null)
  const [laedt, setLaedt] = useState(true)
  const [fehler, setFehler] = useState<string | null>(null)

  useEffect(() => {
    const bisLeistung = tageAddieren(heute, LEISTUNGEN_TAGE)
    const bisFrist = tageAddieren(heute, FRISTEN_TAGE)

    Promise.all([
      // Nicht erledigte Leistungen bis in 14 Tagen (inkl. überfälliger)
      supabase
        .from('leistung')
        .select('*, partner(name)')
        .neq('status', 'erledigt')
        .lte('faellig_am', bisLeistung)
        .order('faellig_am'),
      // Alle Fristen bis in 90 Tagen (Vergangenes wird unten gefiltert)
      supabase.from('fristen').select('*').lte('datum', bisFrist).order('datum'),
      supabase.from('athlet').select('*, athlet_kontakt(typ, ist_notfallkontakt)').eq('aktiv', true).order('nachname'),
      supabase.from('vertrag').select('beginn, ende, volumen_geld, leistung(status)'),
      supabase.from('partner').select('id', { count: 'exact', head: true }).eq('status', 'aktiv'),
    ]).then(([l, f, a, v, p]) => {
      const err = l.error ?? f.error ?? a.error ?? v.error ?? p.error
      if (err) setFehler(err.message)
      setLeistungen((l.data as LeistungMitPartner[]) ?? [])
      setFristen((f.data as Frist[]) ?? [])
      setAthleten((a.data as AthletMitKontakten[]) ?? [])
      setVertraege((v.data as VertragKurz[]) ?? [])
      setAktivePartner(p.count ?? 0)
      setLaedt(false)
    })
  }, [heute])

  // ---------- Kennzahlen ----------
  const saisonVertraege = vertraege.filter((v) => beruehrtSaison(v.beginn, v.ende, saison))
  const volumen = saisonVertraege.reduce((s, v) => s + (v.volumen_geld ?? 0), 0)
  const saisonLeistungen = saisonVertraege.flatMap((v) => v.leistung)
  const quote = erfuellungsquote(saisonLeistungen)

  // ---------- Fristen ----------
  // Leistungen der nächsten 14 Tage stehen schon oben → hier nur spätere.
  // Vergangenes nur zeigen, wenn es noch offen ist (Gegenleistung nicht eingegangen).
  const angezeigteFristen = fristen.filter((f) => {
    if (f.art === 'Leistung') return f.datum > tageAddieren(heute, LEISTUNGEN_TAGE)
    // Vergangenes nur, wenn noch etwas offen ist (Gegenleistung, nicht veröffentlichte PM)
    if (f.datum < heute) return f.art === 'Gegenleistung Sponsor' || f.art === 'Pressemitteilung'
    return true
  })

  // ---------- Athleten mit Lücken (rot zuerst) ----------
  const reihenfolge: Record<Ampel, number> = { rot: 0, gelb: 1, gruen: 2 }
  const unvollstaendig = athleten
    .map((a) => ({ a, v: vollstaendigkeit(a, a.athlet_kontakt) }))
    .filter(({ v }) => v.ampel !== 'gruen')
    .sort((x, y) => reihenfolge[x.v.ampel] - reihenfolge[y.v.ampel])

  // Wie viele aktive Athlet/innen haben keinen Notfallkontakt? (wichtig für Lehrgänge)
  const ohneNotfall = athleten.filter((a) => !a.athlet_kontakt.some(istNotfallkontakt)).length

  function leistungAktualisiert(neu: LeistungMitPartner) {
    // Erledigte verschwinden aus der Liste
    setLeistungen((alt) => alt.map((l) => (l.id === neu.id ? neu : l)).filter((l) => l.status !== 'erledigt'))
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="kicker">Saison {saison.name}</p>
        <h1 className="text-3xl">Heute im Hub</h1>
        <p className="text-sm text-gray-500">
          {new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
        </p>
      </div>

      <Fehler text={fehler} />

      {/* Kennzahlen */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kennzahl titel="Aktive Partner" wert={aktivePartner ?? '…'} />
        <Kennzahl
          titel={`Volumen ${saison.name}`}
          wert={laedt ? '…' : euro(volumen).replace(',00', '')}
          unter={`${saisonVertraege.length} Verträge in der Saison`}
        />
        <Kennzahl
          titel="Erfüllungsquote"
          wert={quote === null ? '–' : `${Math.round(quote * 100)} %`}
          unter={`${saisonLeistungen.filter((l) => l.status === 'erledigt').length}/${saisonLeistungen.length} Leistungen der Saison`}
        />
        <Kennzahl
          titel="Kader"
          wert={laedt ? '…' : athleten.length}
          unter={
            ohneNotfall > 0 ? (
              <span className="text-red-700">{ohneNotfall} ohne Notfallkontakt</span>
            ) : (
              'aktive Athlet/innen'
            )
          }
        />
      </div>

      {/* Fällige Leistungen */}
      <Karte
        titel={`Fällige Leistungen · ${LEISTUNGEN_TAGE} Tage`}
        aktion={
          <Link to="/leistungen" className="text-sm text-gray-500 hover:text-gray-900">
            Alle →
          </Link>
        }
      >
        {laedt ? (
          <p className="text-gray-500">Lädt …</p>
        ) : leistungen.length === 0 ? (
          <p className="text-sm text-gray-500">Nichts fällig bis {datum(tageAddieren(heute, LEISTUNGEN_TAGE))}. 🎉</p>
        ) : (
          <LeistungListe leistungen={leistungen} zeigePartner aktualisiert={leistungAktualisiert} fehler={setFehler} />
        )}
      </Karte>

      {/* Fristen */}
      <Karte titel={`Fristen · ${FRISTEN_TAGE} Tage`}>
        <div className="mb-3 flex flex-wrap gap-3 text-xs text-gray-500">
          <span className="border-l-4 border-l-red-500 pl-1.5">bis 30 Tage</span>
          <span className="border-l-4 border-l-amber-400 pl-1.5">bis 60 Tage</span>
          <span className="border-l-4 border-l-tuerkis pl-1.5">bis 90 Tage</span>
        </div>
        {!laedt && angezeigteFristen.length === 0 && <p className="text-sm text-gray-500">Keine Fristen.</p>}
        <ul className="space-y-1.5">
          {angezeigteFristen.map((f) => {
            const tage = tageZwischen(heute, f.datum)
            const ziel =
              f.art === 'Pressemitteilung'
                ? `/presse/mitteilung/${f.bezug_id}`
                : f.athlet_id && !f.partner_id
                  ? `/athleten/${f.athlet_id}`
                  : `/partner/${f.partner_id}`
            return (
              <li key={`${f.art}-${f.bezug_id}`}>
                <Link
                  to={ziel}
                  className={`flex flex-wrap items-center gap-x-3 rounded border-l-4 bg-gray-50 px-3 py-2 text-sm hover:bg-gray-100 ${dringlichkeit(tage)}`}
                >
                  <span className="w-24 font-semibold">{datum(f.datum)}</span>
                  <span className="min-w-0 flex-1">{f.titel}</span>
                  <span className="text-xs text-gray-500">{f.art}</span>
                  <span className={`w-24 text-right text-xs ${tage < 0 ? 'font-semibold text-red-700' : 'text-gray-500'}`}>
                    {tage < 0 ? `${-tage} Tage überfällig` : tage === 0 ? 'heute' : `in ${tage} Tagen`}
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      </Karte>

      {/* Fehlende Angaben */}
      <Karte titel="Fehlende Angaben im Kader">
        {!laedt && unvollstaendig.length === 0 && (
          <p className="text-sm text-gray-500">Alle Profile vollständig. 🎉</p>
        )}
        <ul className="divide-y divide-gray-100">
          {unvollstaendig.map(({ a, v }) => (
            <li key={a.id}>
              <Link to={`/athleten/${a.id}`} className="flex items-start gap-3 py-2 text-sm hover:bg-gray-50">
                <span className="pt-1">
                  <AmpelPunkt ampel={v.ampel} />
                </span>
                <span className="w-40 shrink-0 font-semibold">
                  {a.vorname} {a.nachname}
                </span>
                <span className="min-w-0 flex-1 text-gray-600">
                  {v.kritisch.length > 0 && <span className="text-red-700">{v.kritisch.join(', ')}</span>}
                  {v.kritisch.length > 0 && v.fehlend.length > 0 && ' · '}
                  {v.fehlend.join(', ')}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Karte>
    </div>
  )
}
