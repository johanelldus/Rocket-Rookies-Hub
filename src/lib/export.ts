/**
 * Hilfsfunktionen für Exporte (CSV/JSON herunterladen).
 * CSV im deutschen Excel-Format: Semikolon als Trenner, UTF-8 mit BOM (Umlaute!).
 */

type Zeile = Record<string, unknown>

/** Wandelt eine Liste von Objekten in CSV um. Spalten = Schlüssel der ersten Zeile (oder vorgegeben). */
export function zuCsv(zeilen: Zeile[], spalten?: string[]): string {
  const kopf = spalten ?? (zeilen[0] ? Object.keys(zeilen[0]) : [])
  const zelle = (wert: unknown) => {
    if (wert === null || wert === undefined) return ''
    const text = typeof wert === 'object' ? JSON.stringify(wert) : String(wert)
    // In Anführungszeichen setzen, wenn Trenner, Anführungszeichen oder Zeilenumbruch vorkommen
    return /[";\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
  }
  const zeilenText = zeilen.map((z) => kopf.map((k) => zelle(z[k])).join(';'))
  return '﻿' + [kopf.join(';'), ...zeilenText].join('\r\n')
}

/** Startet den Download einer Datei im Browser (Text oder fertiger Blob, z. B. PDF) */
export function herunterladen(dateiname: string, inhalt: string | Blob, typ: string) {
  const url = URL.createObjectURL(new Blob([inhalt], { type: typ }))
  const a = document.createElement('a')
  a.href = url
  a.download = dateiname
  a.click()
  URL.revokeObjectURL(url)
}

/** "2026-12-04" für Dateinamen */
export function datumFuerDatei() {
  return new Date().toISOString().slice(0, 10)
}
