/**
 * Setzt die Textstücke einer PDF-Seite (pdf.js) zu Zeilen zusammen:
 * gleiche Höhe (y) = gleiche Zeile, innerhalb der Zeile von links nach rechts.
 */
export type TextStueck = { str: string; transform: number[] }

export function zeilenAusStuecken(stuecke: TextStueck[]): string[] {
  const zeilen = new Map<number, { x: number; t: string }[]>()
  for (const s of stuecke) {
    if (!s.str.trim()) continue
    const y = Math.round(s.transform[5])
    if (!zeilen.has(y)) zeilen.set(y, [])
    zeilen.get(y)!.push({ x: s.transform[4], t: s.str.trim() })
  }
  return [...zeilen.keys()]
    .sort((a, b) => b - a) // PDF-Koordinaten: oben = großes y
    .map((y) =>
      zeilen
        .get(y)!
        .sort((a, b) => a.x - b.x)
        .map((s) => s.t)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim(),
    )
}
