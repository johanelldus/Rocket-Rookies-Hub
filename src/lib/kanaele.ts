import type { KanalMonat } from './typen'

/**
 * Social & Web: Welche Kanäle es gibt und welche Kennzahlen je Monat eingetragen werden.
 *
 * Kennzahl ergänzen = hier eine Zeile hinzufügen (keine DB-Änderung nötig,
 * die Werte liegen als JSON in kanal_monat.werte). Den `schluessel` einer
 * bestehenden Kennzahl nicht mehr ändern – sonst sind alte Werte nicht mehr zu sehen.
 *
 * Arten:
 *  - zahl:  ganze Zahl, Eingabe auch mit Tausenderpunkt ("12.345")
 *  - dauer: Minuten:Sekunden ("1:23"), gespeichert in Sekunden
 *  - text:  freier Text (z. B. meistbesuchte Seite)
 */
export type Kennzahl = {
  schluessel: string
  label: string
  art: 'zahl' | 'dauer' | 'text'
  hilfe?: string
}

export type Kanal = {
  name: string
  quelle: string // Wo finde ich die Zahlen?
  kennzahlen: Kennzahl[]
}

export const KANAELE: Kanal[] = [
  {
    name: 'Instagram',
    quelle: 'Instagram-App → Professionelles Dashboard → Insights, Zeitraum = letzter Monat',
    kennzahlen: [
      { schluessel: 'follower', label: 'Follower', art: 'zahl', hilfe: 'Stand am Monatsende' },
      { schluessel: 'reichweite', label: 'Erreichte Konten', art: 'zahl' },
      { schluessel: 'impressionen', label: 'Aufrufe / Impressionen', art: 'zahl' },
      { schluessel: 'interaktionen', label: 'Interaktionen', art: 'zahl', hilfe: 'Likes, Kommentare, Shares, Saves' },
      { schluessel: 'beitraege', label: 'Beiträge', art: 'zahl', hilfe: 'Feed-Beiträge und Reels im Monat' },
      { schluessel: 'reels_aufrufe', label: 'Reel-Aufrufe', art: 'zahl' },
      { schluessel: 'story_aufrufe', label: 'Story-Aufrufe', art: 'zahl' },
    ],
  },
  {
    name: 'Website',
    quelle: 'Statistik-Tool der Website (z. B. Google Analytics, Matomo), Zeitraum = letzter Monat',
    kennzahlen: [
      { schluessel: 'besucher', label: 'Besucher', art: 'zahl', hilfe: 'Nutzer / eindeutige Besucher' },
      { schluessel: 'sitzungen', label: 'Sitzungen', art: 'zahl' },
      { schluessel: 'seitenaufrufe', label: 'Seitenaufrufe', art: 'zahl' },
      { schluessel: 'verweildauer', label: 'Ø Verweildauer', art: 'dauer', hilfe: 'Minuten:Sekunden, z. B. 1:23' },
      { schluessel: 'top_seite', label: 'Meistbesuchte Seite', art: 'text' },
    ],
  },
]

export function kanalNach(name: string | null | undefined): Kanal {
  return KANAELE.find((k) => k.name === name) ?? KANAELE[0]
}

// ---------- Monate ----------

const MONATSNAMEN = [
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

/** "2026-11-01" → "November 2026" */
export function monatName(monat: string) {
  return `${MONATSNAMEN[Number(monat.slice(5, 7)) - 1]} ${monat.slice(0, 4)}`
}

/** "2026-11-01" → "Nov" (für die Diagramm-Achse) */
export function monatKurz(monat: string) {
  return MONATSNAMEN[Number(monat.slice(5, 7)) - 1].slice(0, 3)
}

/** Ersten des Monats um n Monate verschieben: ("2026-01-01", -1) → "2025-12-01" */
export function monatPlus(monat: string, n: number) {
  const d = new Date(Date.UTC(Number(monat.slice(0, 4)), Number(monat.slice(5, 7)) - 1 + n, 1))
  return d.toISOString().slice(0, 10)
}

/** Erster des Monats eines Datums: "2026-12-09" → "2026-12-01" */
export function monatVon(iso: string) {
  return `${iso.slice(0, 7)}-01`
}

/** Alle Monate von start bis ende (jeweils der 1.), z. B. eine Saison Mai–April */
export function monateZwischen(start: string, ende: string) {
  const liste: string[] = []
  for (let m = monatVon(start); m <= ende; m = monatPlus(m, 1)) liste.push(m)
  return liste
}

/** Link zum Formular eines Monats: /kanaele/Instagram/2026-11 */
export function monatsLink(kanal: string, monat: string) {
  return `/kanaele/${encodeURIComponent(kanal)}/${monat.slice(0, 7)}`
}

// ---------- Werte eingeben und anzeigen ----------

/** Text aus dem Formular → gespeicherter Wert. null = leer, NaN = ungültig */
export function eingabeZuWert(k: Kennzahl, text: string): number | string | null {
  const t = text.trim()
  if (t === '') return null
  if (k.art === 'text') return t
  if (k.art === 'dauer') {
    // "1:23" → 83 Sekunden; nur eine Zahl → Sekunden
    if (t.includes(':')) {
      const [min, sek] = t.split(':').map((x) => Number(x.replace(',', '.')))
      return sek >= 60 ? NaN : Math.round(min * 60 + sek)
    }
    return Math.round(Number(t.replace(',', '.')))
  }
  // Zahl: Tausenderpunkte und Leerzeichen entfernen ("12.345" → 12345)
  return Number(t.replace(/[.\s]/g, '').replace(',', '.'))
}

/** Gespeicherter Wert → Text fürs Formular */
export function wertZuEingabe(k: Kennzahl, wert: number | string | null | undefined): string {
  if (wert == null) return ''
  if (k.art === 'dauer' && typeof wert === 'number') return dauerText(wert)
  return String(wert)
}

/** 83 → "1:23" */
export function dauerText(sekunden: number) {
  return `${Math.floor(sekunden / 60)}:${String(Math.round(sekunden % 60)).padStart(2, '0')}`
}

/** Gespeicherter Wert → Anzeige ("12.345", "1:23 min", Text) */
export function wertText(k: Kennzahl, wert: number | string | null | undefined): string {
  if (wert == null || wert === '') return '–'
  if (typeof wert === 'string') return wert
  if (k.art === 'dauer') return `${dauerText(wert)} min`
  return wert.toLocaleString('de-DE')
}

/** Zahlenwert einer Kennzahl (oder null, wenn leer/Text) */
export function zahlWert(eintrag: KanalMonat | undefined, k: Kennzahl): number | null {
  const w = eintrag?.werte[k.schluessel]
  return typeof w === 'number' ? w : null
}

/** Veränderung zum Vormonat in Prozent (null, wenn nicht berechenbar) */
export function veraenderung(jetzt: number | null, vorher: number | null): number | null {
  if (jetzt == null || vorher == null || vorher === 0) return null
  return ((jetzt - vorher) / vorher) * 100
}

/** "+12 %" / "−3 %" (mit echtem Minuszeichen) */
export function prozentText(p: number) {
  const gerundet = Math.round(p)
  return `${gerundet > 0 ? '+' : gerundet < 0 ? '−' : '±'}${Math.abs(gerundet)} %`
}
