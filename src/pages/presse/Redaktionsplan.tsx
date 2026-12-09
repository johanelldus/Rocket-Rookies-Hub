import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import type { Pressemitteilung } from '../../lib/typen'
import { datum, tageZwischen } from '../../lib/format'
import { heuteIso } from '../../lib/leistungen'
import { naechsterPmStatus } from '../../lib/presse/ordner'
import { Fehler, Karte, knopfPrimaer } from '../../components/Formular'
import { PmStatusEtikett, PresseNav } from './PresseBausteine'

const MONATE = [
  'Januar',
  'Februar',
  'März',
  'April',
  'Mai',
  'Juni',
  'Juli',
  'August',
  'September',
  'Oktober',
  'November',
  'Dezember',
]

/** Redaktionsplan: alle noch nicht veröffentlichten Pressemitteilungen nach Termin */
export function Redaktionsplan() {
  const heute = heuteIso()
  const [liste, setListe] = useState<Pressemitteilung[]>([])
  const [fehler, setFehler] = useState<string | null>(null)
  const [laedt, setLaedt] = useState(true)

  useEffect(() => {
    supabase
      .from('pressemitteilung')
      .select('*')
      .neq('status', 'veröffentlicht')
      .order('geplant_am', { ascending: true, nullsFirst: false })
      .then(({ data, error }) => {
        if (error) setFehler(error.message)
        else setListe(data as Pressemitteilung[])
        setLaedt(false)
      })
  }, [])

  async function weiter(pm: Pressemitteilung) {
    const status = naechsterPmStatus(pm.status)
    const werte: Partial<Pressemitteilung> = { status }
    // Beim Veröffentlichen das Datum setzen (geplantes Datum oder heute)
    if (status === 'veröffentlicht' && !pm.veroeffentlicht_am) werte.veroeffentlicht_am = pm.geplant_am ?? heute
    const { error } = await supabase.from('pressemitteilung').update(werte).eq('id', pm.id)
    if (error) return setFehler(error.message)
    // Veröffentlichte verschwinden aus dem Plan (stehen dann im Archiv)
    setListe((l) =>
      status === 'veröffentlicht'
        ? l.filter((x) => x.id !== pm.id)
        : l.map((x) => (x.id === pm.id ? { ...x, ...werte } : x)),
    )
  }

  // Nach Monat gruppieren; ohne Termin ans Ende
  const gruppen = new Map<string, Pressemitteilung[]>()
  for (const pm of liste) {
    const schluessel = pm.geplant_am ? pm.geplant_am.slice(0, 7) : 'ohne'
    gruppen.set(schluessel, [...(gruppen.get(schluessel) ?? []), pm])
  }
  const monatsName = (k: string) =>
    k === 'ohne' ? 'Ohne Termin' : `${MONATE[Number(k.slice(5, 7)) - 1]} ${k.slice(0, 4)}`

  return (
    <div className="space-y-4">
      <PresseNav />
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h1 className="text-3xl">Redaktionsplan</h1>
        <Link to="/presse/mitteilung/neu" className={knopfPrimaer}>
          + Pressemitteilung
        </Link>
      </div>
      <p className="text-sm text-gray-500">
        Ablauf: Idee → in Arbeit → zur Freigabe → geplant → veröffentlicht. Status antippen = nächster Schritt.
        Veröffentlichte Mitteilungen wandern ins Archiv.
      </p>
      <Fehler text={fehler} />

      {!laedt && liste.length === 0 && (
        <Karte>
          <p className="text-sm text-gray-500">Nichts geplant.</p>
        </Karte>
      )}

      {[...gruppen.entries()].map(([k, eintraege]) => (
        <Karte key={k} titel={monatsName(k)}>
          <ul className="divide-y divide-gray-100">
            {eintraege.map((pm) => {
              const tage = pm.geplant_am ? tageZwischen(heute, pm.geplant_am) : null
              return (
                <li key={pm.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm">
                  <span className="w-24 font-bold">{pm.geplant_am ? datum(pm.geplant_am) : '–'}</span>
                  <Link to={`/presse/mitteilung/${pm.id}`} className="min-w-0 flex-1 hover:underline">
                    <strong>{pm.titel}</strong>
                    {pm.anlass && <span className="text-gray-500"> · {pm.anlass}</span>}
                    {pm.verantwortlich && <span className="text-gray-500"> · {pm.verantwortlich}</span>}
                  </Link>
                  {tage != null && tage < 0 && (
                    <span className="text-xs font-bold text-red-700">{-tage} Tage überfällig</span>
                  )}
                  {tage != null && tage >= 0 && tage <= 7 && (
                    <span className="text-xs text-gray-500">{tage === 0 ? 'heute' : `in ${tage} Tagen`}</span>
                  )}
                  <PmStatusEtikett status={pm.status} onClick={() => weiter(pm)} />
                </li>
              )
            })}
          </ul>
        </Karte>
      ))}
    </div>
  )
}
