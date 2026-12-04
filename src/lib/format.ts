/** "2026-03-01" → "01.03.2026" */
export function datum(iso: string | null | undefined): string {
  if (!iso) return '–'
  const [j, m, t] = iso.slice(0, 10).split('-')
  return `${t}.${m}.${j}`
}

/** 1500 → "1.500 €" */
export function euro(betrag: number | null | undefined): string {
  if (betrag == null) return '–'
  return betrag.toLocaleString('de-DE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 2 })
}

/** Leere Strings aus Formularen als null speichern */
export function leerZuNull(wert: string): string | null {
  const t = wert.trim()
  return t === '' ? null : t
}

/** "1.500,50" oder "1500.50" oder "1500" → 1500.5; leer → null; ungültig → NaN */
export function zahlAusEingabe(wert: string): number | null {
  const t = wert.trim()
  if (t === '') return null
  // Mit Komma: deutsches Format (Punkt = Tausender). Ohne Komma: normale Zahl.
  return t.includes(',') ? Number(t.replace(/\./g, '').replace(',', '.')) : Number(t)
}

/** ISO-Datum minus n Tage, z. B. ("2026-12-31", 90) → "2026-10-02" (zeitzonensicher) */
export function tageAbziehen(iso: string, tage: number): string {
  const [j, m, t] = iso.split('-').map(Number)
  return new Date(Date.UTC(j, m - 1, t - tage)).toISOString().slice(0, 10)
}

/** ISO-Datum plus n Tage (zeitzonensicher) */
export function tageAddieren(iso: string, tage: number): string {
  return tageAbziehen(iso, -tage)
}

/** Anzahl Tage von `von` bis `bis` (beides ISO-Datum); negativ = in der Vergangenheit */
export function tageZwischen(von: string, bis: string): number {
  const utc = (iso: string) => {
    const [j, m, t] = iso.split('-').map(Number)
    return Date.UTC(j, m - 1, t)
  }
  return Math.round((utc(bis) - utc(von)) / 86_400_000)
}
