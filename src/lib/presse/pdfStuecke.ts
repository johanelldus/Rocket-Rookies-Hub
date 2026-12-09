import { pdfSeitenLesen } from '../pdf'
import type { PdfStueck } from './erkennung'

type PdfJsItem = { str?: string; transform: number[]; width: number; height: number; fontName: string }

/** Liest alle Textstücke einer PDF mit Position, Schriftgröße und Schrift (für die PM-Erkennung) */
export function pdfStueckeLesen(datei: File): Promise<PdfStueck[]> {
  return pdfSeitenLesen(datei, (inhalt, seite) =>
    (inhalt.items as PdfJsItem[])
      .filter((it) => typeof it.str === 'string')
      .map((it) => ({
        seite,
        str: it.str!,
        x: it.transform[4],
        y: it.transform[5],
        breite: it.width,
        hoehe: Math.abs(it.transform[3]) || it.height,
        schrift: it.fontName,
      })),
  )
}
