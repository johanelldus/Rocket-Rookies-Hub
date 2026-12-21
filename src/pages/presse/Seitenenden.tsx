import { useEffect, useRef, useState } from 'react'
import type { Editor } from '@tiptap/react'
import type { PmKnoten } from '../../lib/presse/dokument'
import { pdfWerkzeugLaden, seitenumbrueche, type PdfWerkzeug } from '../../lib/presse/pdfExport'
import type { Umbruch } from '../../lib/presse/pdfInhalt'

/** So lange nach der letzten Eingabe warten, bis neu gerechnet wird */
const WARTEZEIT_MS = 500

/**
 * Zeigt im Editor, wo in der fertigen PDF eine A4-Seite endet.
 * Gerechnet wird mit demselben PDF-Aufbau wie beim Export (inkl. Titel, Logos und Fußtext),
 * hier werden die Umbrüche nur noch als Linien über den Text gelegt.
 */
export function Seitenenden({ editor, titel }: { editor: Editor; titel: string }) {
  const [werkzeug, setWerkzeug] = useState<PdfWerkzeug | null>(null)
  const [umbrueche, setUmbrueche] = useState<Umbruch[] | null>(null)
  const [linien, setLinien] = useState<{ y: number; seite: number }[]>([])
  const [fehler, setFehler] = useState(false)
  const ebene = useRef<HTMLDivElement>(null)

  useEffect(() => {
    pdfWerkzeugLaden()
      .then(setWerkzeug)
      .catch(() => setFehler(true))
  }, [])

  // Umbrüche neu berechnen: beim Öffnen und kurz nach jeder Änderung an Text oder Titel
  useEffect(() => {
    if (!werkzeug) return
    let uhr: ReturnType<typeof setTimeout>
    let stand = 0 // nur das Ergebnis der neuesten Berechnung verwenden
    const rechnen = async () => {
      const meiner = ++stand
      try {
        const neu = await seitenumbrueche(werkzeug, titel, editor.getJSON() as PmKnoten)
        if (meiner !== stand) return
        setUmbrueche(neu)
        setFehler(false)
      } catch {
        if (meiner === stand) setFehler(true)
      }
    }
    const geaendert = () => {
      stand++
      clearTimeout(uhr)
      uhr = setTimeout(rechnen, WARTEZEIT_MS)
    }
    geaendert()
    editor.on('update', geaendert)
    return () => {
      stand++
      clearTimeout(uhr)
      editor.off('update', geaendert)
    }
  }, [werkzeug, editor, titel])

  // Umbrüche in Bildschirmhöhen umrechnen – auch wenn sich die Breite ändert (Fenster, Handy drehen)
  useEffect(() => {
    if (!umbrueche || !ebene.current) return
    const messen = () => {
      if (!ebene.current) return
      const oben = ebene.current.getBoundingClientRect().top
      const bloecke = textBloecke(editor)
      setLinien(
        umbrueche.flatMap((u) => {
          const el = bloecke[u.block]
          return el ? [{ y: hoeheImText(el, u) - oben, seite: u.seite }] : []
        }),
      )
    }
    messen()
    let breite = ebene.current.offsetWidth
    const beobachter = new ResizeObserver(([e]) => {
      if (e.target instanceof HTMLElement && e.target.offsetWidth !== breite) {
        breite = e.target.offsetWidth
        messen()
      }
    })
    beobachter.observe(ebene.current)
    return () => beobachter.disconnect()
  }, [umbrueche, editor])

  return (
    <>
      <div ref={ebene} className="pointer-events-none absolute inset-0" aria-hidden="true">
        {linien.map((l) => (
          <div
            key={l.seite}
            data-seite={l.seite}
            className="absolute inset-x-0 border-t-2 border-dashed border-tuerkis"
            style={{ top: l.y - 1 }}
          >
            {/* Beschriftung neben dem Blatt; auf schmalen Bildschirmen nur die Linie */}
            <span className="absolute right-0 bottom-1 hidden text-xs text-gray-500 lg:block">
              Ende Seite {l.seite - 1}
            </span>
            <span className="absolute top-1 right-0 hidden text-xs font-bold text-tuerkis-dunkel lg:block">
              Seite {l.seite}
            </span>
          </div>
        ))}
      </div>
      <p className="mt-2 text-center text-xs text-gray-500">
        {fehler
          ? 'Die Seitenenden können gerade nicht angezeigt werden. Schreiben und Speichern geht trotzdem.'
          : umbrueche
            ? `Fertige PDF: ${umbrueche.length + 1} ${umbrueche.length ? 'Seiten' : 'Seite'} A4${umbrueche.length ? ' (gestrichelte Linie = Seitenende)' : ''}`
            : 'Seitenenden werden berechnet …'}
      </p>
    </>
  )
}

/** Alle Absätze, Überschriften und Trennlinien im Editor – gleiche Reihenfolge wie bloeckeImDokument() */
function textBloecke(editor: Editor): HTMLElement[] {
  const liste: HTMLElement[] = []
  editor.state.doc.descendants((k, pos) => {
    if (k.isTextblock || k.type.name === 'horizontalRule') liste.push(editor.view.nodeDOM(pos) as HTMLElement)
    return !k.isTextblock
  })
  return liste
}

/** Bildschirmhöhe eines Umbruchs: über dem Block oder zwischen zwei seiner Zeilen */
function hoeheImText(el: HTMLElement, u: Umbruch): number {
  // In Tabellen wird immer vor der ganzen Zeile umgebrochen
  const tabellenZeile = el.closest('tr')
  if (tabellenZeile) return tabellenZeile.getBoundingClientRect().top
  if (u.zeile === 0) return el.getBoundingClientRect().top - 5 // Mitte des Absatzabstands

  // Sichtbare Zeilen des Absatzes: Textstücke, die sich in der Höhe überschneiden, gehören zusammen
  const bereich = document.createRange()
  bereich.selectNodeContents(el)
  const zeilen: { oben: number; unten: number }[] = []
  for (const r of [...bereich.getClientRects()].filter((x) => x.height > 0).sort((a, b) => a.bottom - b.bottom)) {
    const letzte = zeilen[zeilen.length - 1]
    if (letzte && r.top < (letzte.oben + letzte.unten) / 2) {
      letzte.oben = Math.min(letzte.oben, r.top)
      letzte.unten = r.bottom
    } else zeilen.push({ oben: r.top, unten: r.bottom })
  }
  // Auf schmalen Bildschirmen hat der Absatz mehr Zeilen als in der PDF → anteilig umrechnen
  const i = Math.min(Math.max(1, Math.round((u.zeile / u.zeilen) * zeilen.length)), zeilen.length - 1)
  if (i < 1) return el.getBoundingClientRect().top
  return (zeilen[i - 1].unten + zeilen[i].oben) / 2
}
