import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { LEISTUNG_KATEGORIEN, LEISTUNG_STATUS } from '../../lib/typen'
import { eingabe, Fehler, Karte } from '../../components/Formular'
import { LeistungListe, type LeistungMitPartner } from '../../components/LeistungListe'
import { Quote } from '../../components/Quote'

/** Sortierung: nach Fälligkeit aufsteigend, Leistungen ohne Datum ans Ende */
function nachFaelligkeit(a: LeistungMitPartner, b: LeistungMitPartner) {
  if (a.faellig_am === b.faellig_am) return a.titel.localeCompare(b.titel)
  if (!a.faellig_am) return 1
  if (!b.faellig_am) return -1
  return a.faellig_am.localeCompare(b.faellig_am)
}

export function LeistungsBoard() {
  const [leistungen, setLeistungen] = useState<LeistungMitPartner[]>([])
  const [laedt, setLaedt] = useState(true)
  const [fehler, setFehler] = useState<string | null>(null)

  // Filter ("offen+" = offen oder in Arbeit)
  const [partnerFilter, setPartnerFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('offen+')
  const [kategorieFilter, setKategorieFilter] = useState('')

  useEffect(() => {
    supabase
      .from('leistung')
      .select('*, partner(name)')
      .then(({ data, error }) => {
        if (error) setFehler(error.message)
        else setLeistungen(data as LeistungMitPartner[])
        setLaedt(false)
      })
  }, [])

  // Alle Partner, die Leistungen haben (für Filter und Quoten-Übersicht)
  const partner = useMemo(() => {
    const map = new Map<string, string>()
    for (const l of leistungen) map.set(l.partner_id, l.partner?.name ?? '?')
    return [...map.entries()].sort((a, b) => a[1].localeCompare(b[1]))
  }, [leistungen])

  const gefiltert = useMemo(
    () =>
      leistungen
        .filter((l) => !partnerFilter || l.partner_id === partnerFilter)
        .filter((l) =>
          statusFilter === '' ? true : statusFilter === 'offen+' ? l.status !== 'erledigt' : l.status === statusFilter,
        )
        .filter((l) => !kategorieFilter || l.kategorie === kategorieFilter)
        .sort(nachFaelligkeit),
    [leistungen, partnerFilter, statusFilter, kategorieFilter],
  )

  // Nach Status-Klick o. Ä. nur die geänderte Leistung im State ersetzen
  function aktualisiert(neu: LeistungMitPartner) {
    setLeistungen((alt) => alt.map((l) => (l.id === neu.id ? neu : l)))
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl text-lila">Leistungen</h1>
      <p className="text-sm text-gray-600">
        Neue Leistungen legst du beim jeweiligen Vertrag auf der{' '}
        <Link to="/partner" className="text-lila underline">
          Partnerseite
        </Link>{' '}
        an. Klick auf den Status schaltet weiter: offen → in Arbeit → erledigt.
      </p>

      <div className="grid gap-2 sm:grid-cols-3">
        <select value={partnerFilter} onChange={(e) => setPartnerFilter(e.target.value)} className={eingabe}>
          <option value="">Alle Partner</option>
          {partner.map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={eingabe}>
          <option value="offen+">Noch nicht erledigt</option>
          {LEISTUNG_STATUS.map((s) => (
            <option key={s}>{s}</option>
          ))}
          <option value="">Alle Status</option>
        </select>
        <select value={kategorieFilter} onChange={(e) => setKategorieFilter(e.target.value)} className={eingabe}>
          <option value="">Alle Kategorien</option>
          {LEISTUNG_KATEGORIEN.map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
      </div>

      <Fehler text={fehler} />

      <Karte titel={`${gefiltert.length} Leistung${gefiltert.length === 1 ? '' : 'en'}`}>
        {laedt ? (
          <p className="text-gray-500">Lädt …</p>
        ) : (
          <LeistungListe leistungen={gefiltert} zeigePartner aktualisiert={aktualisiert} fehler={setFehler} />
        )}
      </Karte>

      {partner.length > 0 && (
        <Karte titel="Erfüllung je Partner">
          <ul className="grid gap-3 sm:grid-cols-2">
            {partner.map(([id, name]) => (
              <li key={id} className="flex items-center justify-between gap-3">
                <Link to={`/partner/${id}`} className="truncate font-semibold hover:underline">
                  {name}
                </Link>
                <div className="w-40 shrink-0">
                  <Quote leistungen={leistungen.filter((l) => l.partner_id === id)} />
                </div>
              </li>
            ))}
          </ul>
        </Karte>
      )}
    </div>
  )
}
