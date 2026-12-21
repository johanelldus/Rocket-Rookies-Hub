import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import type { Pressemitteilung, PresseOrdner, Veroeffentlichung } from '../../lib/typen'
import { datum } from '../../lib/format'
import { heuteIso } from '../../lib/leistungen'
import { naechsterPmStatus, ordnerPfad } from '../../lib/presse/ordner'
import { pdfDateiname, pmAlsPdf, vorlageLaden, vorlageLuecken } from '../../lib/presse/pdfExport'
import { herunterladen } from '../../lib/export'
import { Fehler, Karte, knopfPrimaer, knopfSekundaer } from '../../components/Formular'
import { PmEditor, PmStatusEtikett, PmText } from './PresseBausteine'

/** Lesansicht einer Pressemitteilung + zugehörige Veröffentlichungen */
export function PmAnsicht() {
  const { id } = useParams()
  const [pm, setPm] = useState<Pressemitteilung | null>(null)
  const [ordner, setOrdner] = useState<PresseOrdner[]>([])
  const [artikel, setArtikel] = useState<Veroeffentlichung[]>([])
  const [fehler, setFehler] = useState<string | null>(null)
  const [kopiert, setKopiert] = useState(false)
  const [exportLaeuft, setExportLaeuft] = useState(false)
  const [exportFehler, setExportFehler] = useState<string | null>(null)
  const [luecken, setLuecken] = useState<string[]>([])

  useEffect(() => {
    Promise.all([
      supabase.from('pressemitteilung').select('*').eq('id', id).single(),
      supabase.from('presse_ordner').select('*'),
      supabase.from('veroeffentlichung').select('*').eq('pressemitteilung_id', id).order('datum'),
    ]).then(([p, o, v]) => {
      const err = p.error ?? o.error ?? v.error
      if (err) return setFehler(err.message)
      setPm(p.data as Pressemitteilung)
      setOrdner(o.data as PresseOrdner[])
      setArtikel(v.data as Veroeffentlichung[])
    })
  }, [id])

  // Hinweis, falls in der Export-Vorlage noch etwas fehlt
  useEffect(() => {
    vorlageLaden()
      .then((v) => setLuecken(vorlageLuecken(v)))
      .catch((e: Error) => setExportFehler(`Export-Vorlage: ${e.message}`))
  }, [])

  /** Fertige PDF im Rocket-Rookies-Format herunterladen */
  async function exportieren() {
    if (!pm) return
    setExportFehler(null)
    setExportLaeuft(true)
    try {
      herunterladen(pdfDateiname(pm.titel), await pmAlsPdf(pm), 'application/pdf')
    } catch (e) {
      setExportFehler(`Export fehlgeschlagen: ${(e as Error).message}`)
    }
    setExportLaeuft(false)
  }

  async function weiter() {
    if (!pm) return
    const status = naechsterPmStatus(pm.status)
    const werte: Partial<Pressemitteilung> = { status }
    if (status === 'veröffentlicht' && !pm.veroeffentlicht_am) werte.veroeffentlicht_am = pm.geplant_am ?? heuteIso()
    const { error } = await supabase.from('pressemitteilung').update(werte).eq('id', pm.id)
    if (error) setFehler(error.message)
    else setPm({ ...pm, ...werte })
  }

  /** Titel + Text in die Zwischenablage (z. B. für eine E-Mail an Redaktionen) */
  async function kopieren() {
    if (!pm) return
    const text = `${pm.titel}\n\n${(pm.text ?? '').replace(/^## /gm, '').replace(/^---$/m, '')}`
    await navigator.clipboard.writeText(text)
    setKopiert(true)
    setTimeout(() => setKopiert(false), 2000)
  }

  if (fehler) return <Fehler text={fehler} />
  if (!pm) return <p className="text-gray-500">Lädt …</p>

  const veroeffentlicht = pm.status === 'veröffentlicht'
  const pfad = ordnerPfad(ordner, pm.ordner_id)

  return (
    <div className="space-y-4">
      <Link to={veroeffentlicht ? '/presse/archiv' : '/presse'} className="text-sm text-gray-500 hover:text-gray-900">
        ← {veroeffentlicht ? 'Archiv' : 'Redaktionsplan'}
      </Link>

      <article className="rounded-lg bg-white p-5 shadow-sm sm:p-8">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <p className="kicker">
            Pressemitteilung
            {pm.veroeffentlicht_am && ` · ${datum(pm.veroeffentlicht_am)}`}
            {!veroeffentlicht && pm.geplant_am && ` · geplant ${datum(pm.geplant_am)}`}
          </p>
          <PmStatusEtikett status={pm.status} onClick={veroeffentlicht ? undefined : weiter} />
        </div>
        <h1 className="max-w-2xl text-3xl sm:text-4xl">{pm.titel}</h1>
        <p className="mt-2 text-sm text-gray-500">
          {[pm.ort, pm.autor, pfad && `Ordner: ${pfad}`, pm.anlass && `Anlass: ${pm.anlass}`]
            .filter(Boolean)
            .join(' · ')}
        </p>
        {pm.schlagworte && (
          <div className="mt-2 flex flex-wrap gap-1">
            {pm.schlagworte
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean)
              .map((s) => (
                <span key={s} className="rounded bg-gray-100 px-2 py-0.5 text-xs">
                  {s}
                </span>
              ))}
          </div>
        )}
        <div className="mt-6">
          {pm.text_format ? <PmEditor key={pm.id} inhalt={pm.text_format} nurLesen /> : <PmText text={pm.text} />}
        </div>
      </article>

      <Fehler text={exportFehler} />
      {luecken.length > 0 && (
        <p className="rounded bg-amber-50 p-3 text-sm text-amber-900">
          In der Export-Vorlage fehlt noch: {luecken.join(', ')}.{' '}
          <Link to="/presse/vorlage" className="font-bold underline">
            Vorlage ergänzen
          </Link>
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <button onClick={exportieren} className={knopfPrimaer} disabled={!pm.text || exportLaeuft}>
          {exportLaeuft ? 'PDF wird erstellt …' : 'Export der PM (PDF)'}
        </button>
        <Link to={`/presse/mitteilung/${pm.id}/bearbeiten`} className={knopfSekundaer}>
          Bearbeiten
        </Link>
        <button onClick={kopieren} className={knopfSekundaer} disabled={!pm.text}>
          {kopiert ? 'Kopiert ✓' : 'Text kopieren'}
        </button>
      </div>

      {pm.notizen && (
        <Karte titel="Notizen (intern)">
          <p className="whitespace-pre-wrap text-sm">{pm.notizen}</p>
        </Karte>
      )}

      <Karte
        titel={`Erschienen in (${artikel.length})`}
        aktion={
          <Link to={`/presse/veroeffentlichung/neu?pm=${pm.id}`} className="text-sm font-bold text-tuerkis-dunkel">
            + Veröffentlichung
          </Link>
        }
      >
        {artikel.length === 0 ? (
          <p className="text-sm text-gray-500">Noch keine Veröffentlichung erfasst.</p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {artikel.map((a) => (
              <li key={a.id}>
                <Link
                  to={`/presse/veroeffentlichung/${a.id}`}
                  className="flex flex-wrap gap-x-3 py-2 text-sm hover:bg-gray-50"
                >
                  <span className="w-24 font-bold">{datum(a.datum)}</span>
                  <span className="flex-1">
                    <strong>{a.medium}</strong> ({a.art}){a.titel && ` · ${a.titel}`}
                  </span>
                  {a.journalist && <span className="text-gray-500">{a.journalist}</span>}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Karte>
    </div>
  )
}
