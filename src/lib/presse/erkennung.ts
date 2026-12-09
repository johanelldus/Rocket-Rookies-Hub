/**
 * Erkennt aus den Textstücken einer PDF-Pressemitteilung Titel, Absätze,
 * Zwischenüberschriften, Ort/Datum/Autor und das Kleingedruckte.
 * Reine Logik (keine Supabase-, keine pdf.js-Abhängigkeit) – die Stücke
 * liefert pdfStuecke.ts.
 *
 * Grundannahmen (passen zu PMs aus Word):
 * - Titel: oberste Zeilen mit deutlich größerer Schrift als der Fließtext
 * - Absatz: größerer Zeilenabstand als normal
 * - Zwischenüberschrift: einzeiliger Absatz in der Schrift des Titels
 *   (= fett) oder kurze, auf „:“ endende Zeile in anderer Schrift
 * - Kleingedrucktes (z. B. Sponsor-Fußzeile): deutlich kleinere Schrift
 * - „Oberwiesenthal, den 19.02.2025 Johan Steiniger“ → Ort, Datum, Autor
 */

export type PdfStueck = {
  seite: number
  str: string
  x: number
  y: number // PDF-Koordinate: oben = groß
  breite: number
  hoehe: number // Schriftgröße
  schrift: string // interne Schrift-ID von pdf.js
}

export type PmErkennung = {
  titel: string
  text: string // Format siehe text.ts
  datum: string | null // ISO
  ort: string | null
  autor: string | null
  hinweise: string[]
}

type Zeile = { seite: number; y: number; hoehe: number; schrift: string; text: string }

export function pmErkennen(stuecke: PdfStueck[], dateiname: string): PmErkennung {
  const hinweise: string[] = []
  const zeilen = zeilenBilden(stuecke)
  if (zeilen.length === 0) {
    return {
      titel: dateinameZuTitel(dateiname),
      text: '',
      datum: null,
      ort: null,
      autor: null,
      hinweise: ['Kein Text gefunden – evtl. eine eingescannte PDF (Bild). Text bitte von Hand einfügen.'],
    }
  }

  // Fließtext-Schriftgröße und -Schrift = was die meisten Zeichen hat
  const groesse = haeufigster(zeilen.map((z) => [runde(z.hoehe), z.text.length] as const))
  const brotSchrift = haeufigster(
    zeilen.filter((z) => Math.abs(z.hoehe - groesse) < 0.6).map((z) => [z.schrift, z.text.length] as const),
  )

  // Titel: Zeilen am Anfang mit deutlich größerer Schrift
  let start = 0
  const titelZeilen: Zeile[] = []
  while (start < zeilen.length && zeilen[start].hoehe >= groesse * 1.2) titelZeilen.push(zeilen[start++])
  const titelSchrift = titelZeilen[0]?.schrift ?? null

  // Normaler Zeilenabstand: unteres Viertel aller Abstände zwischen Fließtextzeilen
  // (nicht der häufigste – lange Listen mit Leerzeilen würden sonst gewinnen)
  const abstaende: number[] = []
  for (let i = start + 1; i < zeilen.length; i++) {
    const a = zeilen[i - 1],
      b = zeilen[i]
    const d = a.y - b.y
    if (a.seite === b.seite && !istKlein(a, groesse) && !istKlein(b, groesse) && d > groesse * 0.8 && d < groesse * 3)
      abstaende.push(d)
  }
  abstaende.sort((a, b) => a - b)
  const zeilenAbstand = abstaende.length ? abstaende[Math.floor(abstaende.length * 0.25)] : groesse * 1.5

  // Absätze bilden (normaler Text und Kleingedrucktes getrennt)
  type Absatz = { zeilen: Zeile[]; klein: boolean }
  const absaetze: Absatz[] = []
  let letzte: Zeile | null = null
  for (const z of zeilen.slice(start)) {
    const klein = istKlein(z, groesse)
    const aktuell = absaetze[absaetze.length - 1]
    let neu = !aktuell || aktuell.klein !== klein || !letzte
    if (!neu && letzte) {
      if (letzte.seite !== z.seite) {
        // Seitenwechsel: weiter im Absatz, wenn der Satz noch nicht zu Ende war
        neu = /[.!?:“”"»«)]\s*$/.test(letzte.text)
      } else {
        neu = letzte.y - z.y > (klein ? z.hoehe * 1.9 : zeilenAbstand * 1.3)
      }
    }
    if (neu) absaetze.push({ zeilen: [z], klein })
    else aktuell.zeilen.push(z)
    letzte = z
  }

  // Ort/Datum/Autor-Zeile suchen und herausnehmen
  let datum: string | null = null,
    ort: string | null = null,
    autor: string | null = null
  const ORT_DATUM = /^([A-ZÄÖÜ][\wäöüß .-]+),\s*(?:den\s+)?(\d{1,2})\.(\d{1,2})\.(\d{2,4})\s*(.*)$/
  for (const a of absaetze) {
    if (a.zeilen.length !== 1) continue
    const m = a.zeilen[0].text.match(ORT_DATUM)
    if (!m) continue
    ort = m[1].trim()
    datum = isoDatum(m[2], m[3], m[4])
    autor = m[5].replace(/^[\s–—-]+/, '').trim() || null
    a.zeilen = []
    break
  }
  if (!datum) {
    // Ersatz: erstes Datum im Kleingedruckten oder Text
    for (const z of zeilen) {
      const m = z.text.match(/\b(\d{1,2})\.(\d{1,2})\.(\d{4})\b/)
      if (m) {
        datum = isoDatum(m[1], m[2], m[3])
        break
      }
    }
    hinweise.push(
      datum ? 'Datum geschätzt (erstes Datum im Text) – bitte prüfen.' : 'Kein Datum gefunden – bitte eintragen.',
    )
  }

  // Text zusammensetzen
  const teile: string[] = []
  const kleinTeile: string[] = []
  for (const a of absaetze) {
    if (a.zeilen.length === 0) continue
    const text = zeilenVerbinden(a.zeilen.map((z) => z.text))
    if (a.klein) {
      if (!kleinTeile.includes(text)) kleinTeile.push(text) // Fußzeilen auf jeder Seite nur einmal
      continue
    }
    const eine = a.zeilen.length === 1 ? a.zeilen[0] : null
    const istUeberschrift =
      eine != null &&
      text.length <= 90 &&
      !/^[„"“»«]/.test(text) &&
      ((titelSchrift != null && eine.schrift === titelSchrift && eine.schrift !== brotSchrift) ||
        (eine.schrift !== brotSchrift && /:$/.test(text) && text.length <= 40))
    teile.push(istUeberschrift ? `## ${text}` : text)
  }
  const unterschrift = [ort && datum ? `${ort}, ${deutsch(datum)}` : null, autor].filter(Boolean).join(' · ')
  if (unterschrift || kleinTeile.length) {
    teile.push('---')
    if (unterschrift) teile.push(unterschrift)
    teile.push(...kleinTeile)
  }

  let titel = zeilenVerbinden(titelZeilen.map((z) => z.text))
  if (!titel) {
    titel = dateinameZuTitel(dateiname)
    hinweise.push('Kein Titel erkannt – Dateiname verwendet.')
  }
  const ergebniszeilen = zeilen.filter((z) => /^\d+\.?\s+\d+\s+[A-ZÄÖÜ]{2,}/.test(z.text)).length
  if (ergebniszeilen > 10)
    hinweise.push(
      'Sieht aus wie eine Ergebnisliste, nicht wie eine Pressemitteilung – Ergebnisse unter „Wettkämpfe → Importieren“ einlesen.',
    )
  else if (teile.filter((t) => !t.startsWith('##') && t !== '---').length < 2)
    hinweise.push('Sehr wenig Fließtext erkannt – bitte prüfen.')

  return { titel, text: teile.join('\n\n'), datum, ort, autor, hinweise }
}

// ---------------------------------------------------------------------

function zeilenBilden(stuecke: PdfStueck[]): Zeile[] {
  const ergebnis: Zeile[] = []
  const seiten = [...new Set(stuecke.map((s) => s.seite))].sort((a, b) => a - b)
  for (const seite of seiten) {
    const gruppen: { y: number; teile: PdfStueck[] }[] = []
    for (const s of stuecke.filter((s) => s.seite === seite && s.str !== '')) {
      let g = gruppen.find((g) => Math.abs(g.y - s.y) <= Math.max(2, s.hoehe * 0.3))
      if (!g) gruppen.push((g = { y: s.y, teile: [] }))
      g.teile.push(s)
    }
    gruppen.sort((a, b) => b.y - a.y)
    for (const g of gruppen) {
      g.teile.sort((a, b) => a.x - b.x)
      let text = ''
      let ende = -Infinity
      for (const t of g.teile) {
        // Leerzeichen ergänzen, wenn zwischen zwei Stücken sichtbar Platz ist
        if (text && !/\s$/.test(text) && !/^\s/.test(t.str) && t.x - ende > t.hoehe * 0.15) text += ' '
        text += t.str
        ende = t.x + t.breite
      }
      text = text
        .replace(/\s+(\p{M})/gu, '$1') // getrennte Umlaut-Punkte wieder anhängen (o + ¨ → ö)
        .normalize('NFC')
        .replace(/\s+/g, ' ')
        .trim()
      if (!text) continue
      // Schrift/Größe der Zeile = die des längsten Stücks
      const haupt = g.teile.reduce((a, b) => (b.str.length > a.str.length ? b : a))
      ergebnis.push({ seite, y: g.y, hoehe: Math.max(...g.teile.map((t) => t.hoehe)), schrift: haupt.schrift, text })
    }
  }
  return ergebnis
}

/**
 * Zeilen eines Absatzes verbinden:
 * - „Biathlon-“ + „Elite“ → „Biathlon-Elite“
 * - Aufzählungspunkte (•, ▪, ●, ◦) beginnen eine neue Zeile
 */
function zeilenVerbinden(zeilen: string[]) {
  return zeilen.reduce((acc, z) => {
    if (!acc) return z
    if (/^[•▪●◦]/.test(z)) return `${acc}\n${z}`
    if (/[A-Za-zÄÖÜäöüß]-$/.test(acc) && /^[A-ZÄÖÜ]/.test(z)) return acc + z
    return `${acc} ${z}`
  }, '')
}

const istKlein = (z: Zeile, groesse: number) => z.hoehe < groesse * 0.85

function haeufigster<T>(paare: readonly (readonly [T, number])[]): T {
  const summe = new Map<T, number>()
  for (const [k, n] of paare) summe.set(k, (summe.get(k) ?? 0) + n)
  return [...summe.entries()].sort((a, b) => b[1] - a[1])[0][0]
}

const runde = (x: number) => Math.round(x * 2) / 2

function isoDatum(t: string, m: string, j: string) {
  const jahr = j.length === 2 ? `20${j}` : j
  return `${jahr}-${m.padStart(2, '0')}-${t.padStart(2, '0')}`
}

const deutsch = (iso: string) => iso.split('-').reverse().join('.')

function dateinameZuTitel(name: string) {
  return name
    .replace(/\.pdf$/i, '')
    .replace(/^PM[_\s-]*/i, '')
    .replace(/[_]+/g, ' ')
    .trim()
}
