import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import type { Leistung, LeistungStatus } from '../lib/typen'
import { datum } from '../lib/format'
import { heuteIso, naechsterStatus } from '../lib/leistungen'
import { dateiOeffnen } from '../lib/dateien'
import { sichererLink } from '../lib/sicherheit'

/** Leistung, optional mit Partnername (für das Board über alle Partner) */
export type LeistungMitPartner = Leistung & { partner?: { name: string } | null }

type Props = {
  leistungen: LeistungMitPartner[]
  /** Partnername in jeder Zeile anzeigen (Board) */
  zeigePartner?: boolean
  /** Wird nach einer Änderung mit der aktualisierten Leistung aufgerufen */
  aktualisiert: (l: LeistungMitPartner) => void
  /** Wird bei Fehlern aufgerufen */
  fehler: (text: string) => void
}

const STATUS_FARBE: Record<LeistungStatus, string> = {
  offen: 'bg-gray-100 text-gray-700 border-gray-300',
  'in Arbeit': 'bg-amber-100 text-amber-800 border-amber-300',
  erledigt: 'bg-tuerkis/15 text-tuerkis-dunkel border-tuerkis/40',
}

/** Liste von Leistungen mit Status-Klick, "+1" und Nachweis-Anzeige */
export function LeistungListe({ leistungen, zeigePartner, aktualisiert, fehler }: Props) {
  const heute = heuteIso()

  async function aendern(l: LeistungMitPartner, werte: Partial<Leistung>) {
    const { error } = await supabase.from('leistung').update(werte).eq('id', l.id)
    if (error) fehler(error.message)
    else aktualisiert({ ...l, ...werte })
  }

  if (leistungen.length === 0) return <p className="text-sm text-gray-500">Keine Leistungen.</p>

  return (
    <ul className="divide-y divide-gray-100">
      {leistungen.map((l) => {
        const ueberfaellig = l.status !== 'erledigt' && !!l.faellig_am && l.faellig_am < heute
        return (
          <li key={l.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3 text-sm">
            {/* Status-Knopf: Klick schaltet weiter */}
            <button
              onClick={() => aendern(l, { status: naechsterStatus(l.status) })}
              title="Klicken, um den Status zu ändern"
              className={`w-24 shrink-0 rounded-full border px-2 py-1 text-xs font-semibold ${STATUS_FARBE[l.status]}`}
            >
              {l.status}
            </button>

            <div className="min-w-0 flex-1">
              <Link to={`/leistung/${l.id}`} className="font-semibold hover:underline">
                {l.titel}
              </Link>
              <p className="text-gray-500">
                {zeigePartner && l.partner && (
                  <Link to={`/partner/${l.partner_id}`} className="text-lila hover:underline">
                    {l.partner.name}
                  </Link>
                )}
                {zeigePartner && l.partner && ' · '}
                {l.kategorie}
              </p>
            </div>

            {/* Fortschritt Ist/Soll mit +1 */}
            <div className="flex items-center gap-1">
              <span className={l.ist_anzahl >= l.soll_anzahl ? 'text-tuerkis-dunkel' : 'text-gray-700'}>
                {l.ist_anzahl}/{l.soll_anzahl}
              </span>
              <button
                onClick={() => aendern(l, { ist_anzahl: l.ist_anzahl + 1 })}
                title="Ist-Anzahl um 1 erhöhen"
                className="rounded border border-gray-300 px-1.5 text-xs hover:bg-gray-100"
              >
                +1
              </button>
            </div>

            {/* Fälligkeit */}
            <span className={`w-24 text-right ${ueberfaellig ? 'font-semibold text-red-600' : 'text-gray-600'}`}>
              {l.faellig_am ? datum(l.faellig_am) : 'ohne Datum'}
            </span>

            {/* Nachweis */}
            <span className="w-16 text-right">
              {l.nachweis_pfad && (
                <button onClick={() => dateiOeffnen('nachweise', l.nachweis_pfad!)} className="text-lila underline">
                  Datei
                </button>
              )}
              {!l.nachweis_pfad && sichererLink(l.nachweis_link) && (
                <a href={sichererLink(l.nachweis_link)!} target="_blank" rel="noopener noreferrer" className="text-lila underline">
                  Link
                </a>
              )}
              {!l.nachweis_pfad && !sichererLink(l.nachweis_link) && <span className="text-gray-300">–</span>}
            </span>
          </li>
        )
      })}
    </ul>
  )
}
