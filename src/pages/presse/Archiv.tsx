import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import type { Pressemitteilung, PresseOrdner } from '../../lib/typen'
import { datum } from '../../lib/format'
import { anreisser } from '../../lib/presse/text'
import { mitUnterordnern, ordnerBaum, ordnerFlach, ordnerPfad, type OrdnerKnoten } from '../../lib/presse/ordner'
import { eingabe, Fehler, Karte, knopfPrimaer, knopfSekundaer } from '../../components/Formular'
import { PresseNav } from './PresseBausteine'

/** Auswahl links: alle, ohne Ordner oder ein bestimmter Ordner (inkl. Unterordner) */
type Auswahl = 'alle' | 'ohne' | string

/** Archiv: veröffentlichte Pressemitteilungen in frei verschachtelbaren Ordnern */
export function Archiv() {
  const [pms, setPms] = useState<Pressemitteilung[]>([])
  const [ordner, setOrdner] = useState<PresseOrdner[]>([])
  const [auswahl, setAuswahl] = useState<Auswahl>('alle')
  const [suche, setSuche] = useState('')
  const [fehler, setFehler] = useState<string | null>(null)

  async function laden() {
    const [p, o] = await Promise.all([
      supabase
        .from('pressemitteilung')
        .select('*')
        .eq('status', 'veröffentlicht')
        .order('veroeffentlicht_am', { ascending: false, nullsFirst: false }),
      supabase.from('presse_ordner').select('*'),
    ])
    const err = p.error ?? o.error
    if (err) return setFehler(err.message)
    setPms(p.data as Pressemitteilung[])
    setOrdner(o.data as PresseOrdner[])
  }

  useEffect(() => {
    laden()
  }, [])

  const baum = useMemo(() => ordnerBaum(ordner), [ordner])

  // Anzahl je Ordner inkl. Unterordner
  const anzahl = (id: string) => {
    const ids = mitUnterordnern(ordner, id)
    return pms.filter((p) => p.ordner_id && ids.has(p.ordner_id)).length
  }

  // Angezeigte Liste: Suche gilt immer über alles, sonst nach Ordner
  const begriff = suche.trim().toLowerCase()
  const angezeigt = pms.filter((p) => {
    if (begriff) return [p.titel, p.text, p.schlagworte, p.anlass].some((t) => t?.toLowerCase().includes(begriff))
    if (auswahl === 'alle') return true
    if (auswahl === 'ohne') return !p.ordner_id
    return p.ordner_id != null && mitUnterordnern(ordner, auswahl).has(p.ordner_id)
  })

  // ---------- Ordner anlegen / umbenennen / löschen ----------
  async function ordnerNeu(elternId: string | null) {
    const name = prompt(elternId ? `Unterordner in „${ordnerPfad(ordner, elternId)}“:` : 'Name des neuen Ordners:')
    if (!name?.trim()) return
    const { error } = await supabase.from('presse_ordner').insert({ name: name.trim(), eltern_id: elternId })
    if (error) return setFehler(error.message)
    laden()
  }

  async function ordnerUmbenennen(o: PresseOrdner) {
    const name = prompt('Neuer Name:', o.name)
    if (!name?.trim() || name.trim() === o.name) return
    const { error } = await supabase.from('presse_ordner').update({ name: name.trim() }).eq('id', o.id)
    if (error) return setFehler(error.message)
    laden()
  }

  async function ordnerLoeschen(o: PresseOrdner) {
    const n = anzahl(o.id)
    if (
      !confirm(
        `Ordner „${o.name}“ samt Unterordnern löschen?` +
          (n ? `\n\nDie ${n} Pressemitteilung(en) darin bleiben erhalten und landen in „Ohne Ordner“.` : ''),
      )
    )
      return
    const { error } = await supabase.from('presse_ordner').delete().eq('id', o.id)
    if (error) return setFehler(error.message)
    setAuswahl('alle')
    laden()
  }

  async function verschieben(pm: Pressemitteilung, ordnerId: string) {
    const ziel = ordnerId || null
    const { error } = await supabase.from('pressemitteilung').update({ ordner_id: ziel }).eq('id', pm.id)
    if (error) return setFehler(error.message)
    setPms((l) => l.map((p) => (p.id === pm.id ? { ...p, ordner_id: ziel } : p)))
  }

  const gewaehlterOrdner = ordner.find((o) => o.id === auswahl)
  const flach = ordnerFlach(baum)

  return (
    <div className="space-y-4">
      <PresseNav />
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h1 className="text-3xl">Archiv</h1>
        <div className="flex flex-wrap gap-2">
          <Link to="/presse/import" className={knopfPrimaer}>
            PDF importieren
          </Link>
          <Link to="/presse/mitteilung/neu" className={knopfSekundaer}>
            + Neu
          </Link>
        </div>
      </div>
      <Fehler text={fehler} />

      <div className="grid gap-4 md:grid-cols-[16rem_1fr]">
        {/* Ordnerbaum */}
        <Karte
          titel="Ordner"
          aktion={
            <button onClick={() => ordnerNeu(null)} className="text-sm font-bold text-tuerkis-dunkel">
              + Ordner
            </button>
          }
        >
          <ul className="space-y-0.5 text-sm">
            <OrdnerEintrag
              name="Alle"
              anzahl={pms.length}
              aktiv={auswahl === 'alle'}
              onClick={() => setAuswahl('alle')}
            />
            <OrdnerEintrag
              name="Ohne Ordner"
              anzahl={pms.filter((p) => !p.ordner_id).length}
              aktiv={auswahl === 'ohne'}
              onClick={() => setAuswahl('ohne')}
            />
            {baum.map((k) => (
              <OrdnerZweig key={k.id} knoten={k} auswahl={auswahl} setAuswahl={setAuswahl} anzahl={anzahl} />
            ))}
          </ul>

          {gewaehlterOrdner && (
            <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 border-t border-gray-100 pt-2 text-xs">
              <button onClick={() => ordnerNeu(gewaehlterOrdner.id)} className="font-bold text-tuerkis-dunkel">
                + Unterordner
              </button>
              <button onClick={() => ordnerUmbenennen(gewaehlterOrdner)} className="text-gray-600 hover:text-gray-900">
                Umbenennen
              </button>
              <button onClick={() => ordnerLoeschen(gewaehlterOrdner)} className="text-red-700">
                Löschen
              </button>
            </div>
          )}
        </Karte>

        {/* Liste */}
        <div className="space-y-3">
          <input
            type="search"
            value={suche}
            onChange={(e) => setSuche(e.target.value)}
            placeholder="Suchen in Titel, Text, Schlagworten …"
            className={`${eingabe} mt-0`}
          />
          <p className="text-sm text-gray-500">
            {begriff
              ? `${angezeigt.length} Treffer im ganzen Archiv`
              : auswahl === 'alle'
                ? `${angezeigt.length} Pressemitteilungen`
                : auswahl === 'ohne'
                  ? `Ohne Ordner · ${angezeigt.length}`
                  : `${ordnerPfad(ordner, auswahl)} · ${angezeigt.length}`}
          </p>

          {angezeigt.length === 0 && (
            <Karte>
              <p className="text-sm text-gray-500">Keine Pressemitteilungen.</p>
            </Karte>
          )}

          {angezeigt.map((pm) => (
            <div key={pm.id} className="rounded-lg bg-white p-4 shadow-sm">
              <p className="text-xs font-bold uppercase tracking-wide text-gray-500">
                {pm.veroeffentlicht_am ? datum(pm.veroeffentlicht_am) : 'ohne Datum'}
                {pm.anlass && ` · ${pm.anlass}`}
              </p>
              <Link to={`/presse/mitteilung/${pm.id}`} className="hover:underline">
                <h2 className="text-lg">{pm.titel}</h2>
              </Link>
              <p className="mt-1 text-sm text-gray-600">{anreisser(pm.text)}</p>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-gray-500">
                <span>Ordner:</span>
                <select
                  value={pm.ordner_id ?? ''}
                  onChange={(e) => verschieben(pm, e.target.value)}
                  className="rounded border border-gray-300 bg-white px-1 py-0.5"
                  aria-label="In Ordner verschieben"
                >
                  <option value="">– ohne –</option>
                  {flach.map((o) => (
                    <option key={o.id} value={o.id}>
                      {'  '.repeat(o.tiefe)}
                      {o.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function OrdnerEintrag({
  name,
  anzahl,
  aktiv,
  onClick,
  einzug = 0,
  istOrdner = false,
}: {
  name: string
  anzahl: number
  aktiv: boolean
  onClick: () => void
  einzug?: number
  istOrdner?: boolean
}) {
  return (
    <li>
      <button
        onClick={onClick}
        style={{ paddingLeft: `${0.5 + einzug * 0.9}rem` }}
        className={`flex w-full items-center justify-between gap-2 rounded py-1 pr-2 text-left ${
          aktiv ? 'bg-lila/10 font-bold text-lila' : 'hover:bg-gray-50'
        }`}
      >
        <span className="truncate">
          {istOrdner && '📁 '}
          {name}
        </span>
        <span className="text-xs text-gray-400">{anzahl}</span>
      </button>
    </li>
  )
}

function OrdnerZweig({
  knoten,
  auswahl,
  setAuswahl,
  anzahl,
}: {
  knoten: OrdnerKnoten
  auswahl: Auswahl
  setAuswahl: (a: Auswahl) => void
  anzahl: (id: string) => number
}) {
  return (
    <>
      <OrdnerEintrag
        name={knoten.name}
        anzahl={anzahl(knoten.id)}
        aktiv={auswahl === knoten.id}
        onClick={() => setAuswahl(knoten.id)}
        einzug={knoten.tiefe}
        istOrdner
      />
      {knoten.kinder.map((k) => (
        <OrdnerZweig key={k.id} knoten={k} auswahl={auswahl} setAuswahl={setAuswahl} anzahl={anzahl} />
      ))}
    </>
  )
}
