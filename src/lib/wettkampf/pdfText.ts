import { pdfSeitenLesen } from '../pdf'
import { zeilenAusStuecken, type TextStueck } from './zeilen'

/** Liest alle Textzeilen einer Ergebnisliste (Zeile = gleiche Höhe auf der Seite) */
export function pdfZeilenLesen(datei: File): Promise<string[]> {
  return pdfSeitenLesen(datei, (inhalt) => zeilenAusStuecken(inhalt.items as TextStueck[]))
}
