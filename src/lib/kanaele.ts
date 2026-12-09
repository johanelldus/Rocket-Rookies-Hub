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
 *
 * Stand aus Zuwachs (z. B. Followerstand aus „Neue Follower“):
 *  Eine Kennzahl mit `zuwachs: '<schluessel>'` muss nur in EINEM Monat eingetragen
 *  werden. Für alle anderen Monate wird sie über den monatlichen Zuwachs vor- und
 *  zurückgerechnet (siehe `staendeBerechnen`). Eingetragene Werte gehen immer vor.
 */
export type Kennzahl = {
  schluessel: string
  label: string
  art: 'zahl' | 'dauer' | 'text'
  hilfe?: string
  zuwachs?: string // Schlüssel der Kennzahl mit dem monatlichen Zuwachs
  negativErlaubt?: boolean // z. B. Zuwachs, wenn mehr Follower gehen als kommen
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
      {
        schluessel: 'follower_stand',
        label: 'Followerstand',
        art: 'zahl',
        zuwachs: 'follower',
        hilfe: 'Nur in einem Monat nötig (Stand am Monatsende) – die übrigen Monate werden berechnet',
      },
      // Schlüssel bleibt "follower" (alte Einträge), gemeint ist der Zuwachs im Monat
      {
        schluessel: 'follower',
        label: 'Neue Follower',
        art: 'zahl',
        negativErlaubt: true,
        hilfe: 'Zuwachs im Monat (bei Verlust mit Minus)',
      },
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
  // Betrag im Nenner, damit es auch bei negativem Vormonat (z. B. Follower-Verlust) stimmt
  return ((jetzt - vorher) / Math.abs(vorher)) * 100
}

/** "+12 %" / "−3 %" (mit echtem Minuszeichen) */
export function prozentText(p: number) {
  const gerundet = Math.round(p)
  return `${gerundet > 0 ? '+' : gerundet < 0 ? '−' : '±'}${Math.abs(gerundet)} %`
}

// ---------- Stand aus Zuwachs berechnen ----------

/**
 * Ergänzt Kennzahlen mit `zuwachs` (z. B. Followerstand) für alle Monate, in denen sie
 * nicht eingetragen sind – ausgehend von jedem eingetragenen Stand:
 *  - vorwärts:  Stand(nächster Monat) = Stand + Zuwachs(nächster Monat)
 *  - rückwärts: Stand(Vormonat)       = Stand − Zuwachs(dieser Monat)
 * Die Kette bricht ab, wenn ein Monat fehlt oder sein Zuwachs leer ist.
 *
 * Gibt neue Einträge zurück (Original bleibt unverändert) und die Menge der
 * berechneten Werte als "monat|schluessel", damit man sie markieren kann.
 */
export function staendeBerechnen(kanal: Kanal, eintraege: KanalMonat[]) {
  const nachMonat = new Map(eintraege.map((e) => [e.monat, { ...e, werte: { ...e.werte } }]))
  const berechnet = new Set<string>()

  for (const k of kanal.kennzahlen) {
    if (!k.zuwachs) continue
    const z = k.zuwachs
    const zuwachs = (monat: string) => {
      const w = nachMonat.get(monat)?.werte[z]
      return typeof w === 'number' ? w : null
    }
    const istEingetragen = (monat: string) =>
      typeof eintraege.find((e) => e.monat === monat)?.werte[k.schluessel] === 'number'
    const setzen = (monat: string, wert: number) => {
      const e = nachMonat.get(monat)
      if (!e || istEingetragen(monat) || berechnet.has(`${monat}|${k.schluessel}`)) return false
      e.werte[k.schluessel] = wert
      berechnet.add(`${monat}|${k.schluessel}`)
      return true
    }

    const anker = eintraege.filter((e) => istEingetragen(e.monat))
    for (const a of anker) {
      const start = a.werte[k.schluessel] as number

      // vorwärts
      let stand = start
      for (let m = monatPlus(a.monat, 1); ; m = monatPlus(m, 1)) {
        const zu = zuwachs(m)
        if (zu == null || !setzen(m, stand + zu)) break
        stand += zu
      }

      // rückwärts
      stand = start
      for (let m = a.monat; ; m = monatPlus(m, -1)) {
        const zu = zuwachs(m)
        if (zu == null || !setzen(monatPlus(m, -1), stand - zu)) break
        stand -= zu
      }
    }
  }

  const ergebnis = eintraege.map((e) => nachMonat.get(e.monat)!)
  return { eintraege: ergebnis, berechnet }
}

// ---------- Saison zusammenfassen ----------

/**
 * Wert einer Kennzahl über mehrere Monate (z. B. alle abgeschlossenen Monate der Saison):
 *  - Stand (Kennzahl mit `zuwachs`, z. B. Followerstand): letzter bekannter Wert
 *  - dauer (Ø Verweildauer): Durchschnitt der Monate
 *  - zahl: Summe der Monate (Hinweis: „Erreichte Konten“ zählt dieselbe Person in
 *    mehreren Monaten mehrfach – es ist die Summe der Monatswerte)
 *  - text: häufigster Eintrag
 * `eintraege` aufsteigend nach Monat, bereits mit `staendeBerechnen` ergänzt.
 */
export function saisonWert(k: Kennzahl, eintraege: KanalMonat[]): { wert: number | string | null; hinweis: string } {
  if (k.art === 'text') {
    const anzahl = new Map<string, number>()
    for (const e of eintraege) {
      const w = e.werte[k.schluessel]
      if (typeof w === 'string' && w) anzahl.set(w, (anzahl.get(w) ?? 0) + 1)
    }
    const top = [...anzahl].sort((a, b) => b[1] - a[1])[0]
    return { wert: top?.[0] ?? null, hinweis: top ? `am häufigsten (${top[1]}×)` : '' }
  }

  const mitWert = eintraege.filter((e) => zahlWert(e, k) != null)
  if (mitWert.length === 0) return { wert: null, hinweis: '' }
  const werte = mitWert.map((e) => zahlWert(e, k)!)

  if (k.zuwachs) {
    const letzter = mitWert[mitWert.length - 1]
    return { wert: werte[werte.length - 1], hinweis: `Stand ${monatName(letzter.monat)}` }
  }
  const summe = werte.reduce((s, w) => s + w, 0)
  if (k.art === 'dauer') return { wert: Math.round(summe / werte.length), hinweis: 'Ø der Monate' }
  return { wert: summe, hinweis: `Ø ${Math.round(summe / werte.length).toLocaleString('de-DE')} je Monat` }
}
