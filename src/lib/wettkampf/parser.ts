/**
 * Erkennung von Ergebnislisten (reine Logik, keine Abhängigkeiten).
 *
 * Unterstützte Formate:
 *   1. DSV-Deutschlandpokal (PDF, Zeitnahme RaceResult): pro Altersklasse ein Block
 *   2. Test-App (PDF): eine Tabelle mit Kopfzeile "Pl. Name Kl. L L S S Schießz. R1 …"
 *   3. Test-App (CSV): gleiche Spalten wie die PDF
 *
 * Grundidee: Es werden nur die EIGENEN Athlet/innen übernommen (Abgleich über
 * Name + Jahrgang). Von allen anderen werden nur Bezugswerte berechnet
 * (Teilnehmerzahl, Siegerzeit, beste Laufzeit, Laufrang).
 *
 * Neues Format? → eigene Funktion nach dem Muster von `deutschlandpokal()` schreiben
 * und in `pdfErkennen()` einhängen.
 */
import type { ErgebnisStatus, ErgebnisWerte, Untergrund, WettkampfArt, WettkampfKategorie } from '../typen'

// ---------------------------------------------------------------------
// Ergebnis-Typen der Erkennung
// ---------------------------------------------------------------------
export type AthletZumAbgleich = {
  id: string
  vorname: string
  nachname: string
  geburtsdatum: string | null
  geschlecht?: 'w' | 'm' | null
}

export type ErkannteMeta = {
  datum: string // ISO
  name: string
  ort: string | null
  art: WettkampfArt
  untergrund: Untergrund
  kategorie: WettkampfKategorie
  auflage: string | null
  quelle: string
}

export type ErkannteZeile = {
  /** Name, wie er in der Liste steht */
  name: string
  /** Zugeordnete eigene Athlet/in (null = nicht zugeordnet) */
  athlet_id: string | null
  werte: ErgebnisWerte
}

export type Erkennung = {
  format: 'Deutschlandpokal' | 'Test-App (PDF)' | 'Test-App (CSV)'
  meta: ErkannteMeta
  zeilen: ErkannteZeile[]
  /** Nur Test-App: alle Zeilen sind Teamzeilen und sollen zur Auswahl stehen */
  alleZeilenZeigen: boolean
  hinweise: string[]
}

// ---------------------------------------------------------------------
// Kleine Helfer
// ---------------------------------------------------------------------

/** "19:15,8" / "+0:29,6" / "1:02:03,4" / "2:36.6" / "+1:38" → Sekunden; "--" / leer → null */
export function zeitZuSekunden(text: string | null | undefined): number | null {
  if (!text) return null
  const t = text.trim().replace(/^[+]/, '').replace(',', '.')
  if (!/^\d{1,2}(:\d{1,2}){0,2}(\.\d+)?$/.test(t)) return null
  return t.split(':').reduce((summe, teil) => summe * 60 + Number(teil), 0)
}

const ZEIT = /^[+]?\d{1,2}:\d{2}(:\d{2})?([.,]\d+)?$/
const runden = (n: number) => Math.round(n * 10) / 10

function leereWerte(): ErgebnisWerte {
  return {
    altersklasse: null,
    startnummer: null,
    status: 'Ziel',
    platz: null,
    teilnehmer: null,
    fehler: null,
    strafzeit_s: null,
    laufzeit_s: null,
    gesamtzeit_s: null,
    rueckstand_s: null,
    rueckstand_prozent: null,
    lauf_rueckstand_s: null,
    lauf_rueckstand_prozent: null,
    laufrang: null,
    punkte: null,
    schiesszeit_s: null,
    rundenzeiten_s: null,
    netto_laufzeit_s: null,
    siegerzeit_s: null,
    beste_laufzeit_s: null,
    notizen: null,
  }
}

/** "19.09.2026" → "2026-09-19" */
function isoDatum(deutsch: string): string {
  const [t, m, j] = deutsch.split('.')
  return `${j}-${m.padStart(2, '0')}-${t.padStart(2, '0')}`
}

/** Groß-/Kleinschreibung und Akzente vereinheitlichen */
const norm = (s: string) => s.toLocaleUpperCase('de-DE').replace(/\s+/g, ' ').trim()

/**
 * Wort komplett in Großbuchstaben (= Nachname in DSV-Listen)?
 * Achtung: „GROß“ – das ß hat keinen Großbuchstaben, deshalb wird es hier ignoriert.
 */
const istVersal = (w: string) => /\p{L}/u.test(w) && !/\p{Ll}/u.test(w.replace(/ß/g, ''))

/** Wettkampfart aus einem Text wie "kurz EINZEL" oder "Verfolger" */
export function artAusText(text: string): WettkampfArt {
  const t = norm(text)
  if (t.includes('SUPER')) return 'Supersprint'
  if (t.includes('SPRINT')) return 'Sprint'
  if (t.includes('KURZ') && t.includes('EINZEL')) return 'Kurzeinzel'
  if (t.includes('EINZEL')) return 'Einzel'
  if (t.includes('VERFOLG')) return 'Verfolgung'
  if (t.includes('MASSEN')) return 'Massenstart'
  return 'Sonstiges'
}

/** Untergrund: "Cross" im Titel → Cross, "Roller" → Skiroller, sonst nach Monat (Mai–Oktober = Skiroller) */
export function untergrundRaten(titel: string, isoDatumText: string): Untergrund {
  const t = norm(titel)
  if (t.includes('CROSS')) return 'Cross'
  if (t.includes('ROLLER')) return 'Skiroller'
  const monat = Number(isoDatumText.slice(5, 7))
  return monat >= 5 && monat <= 10 ? 'Skiroller' : 'Ski'
}

/**
 * Sucht die passende eigene Athlet/in.
 * - Nachname darf abgeschnitten sein (lange Namen werden in Listen gekürzt)
 * - Nur Vorname (Test-App): passt, wenn der Vorname im Team eindeutig ist
 */
export function zuordnen(
  athleten: AthletZumAbgleich[],
  vorname: string,
  nachname: string | null,
  jahrgang: number | null,
): string | null {
  const v = norm(vorname)
  const n = nachname ? norm(nachname) : null
  const namePasst = athleten.filter((a) => {
    const av = norm(a.vorname)
    const vornamePasst = av === v || av.startsWith(v + ' ') || v.startsWith(av + ' ')
    if (!vornamePasst) return false
    if (n) {
      const an = norm(a.nachname)
      const nachnamePasst = an === n || (n.length >= 5 && an.startsWith(n))
      if (!nachnamePasst) return false
    }
    return true
  })
  // Erst mit Jahrgang abgleichen; passt dann niemand, reicht der Name allein, wenn er eindeutig ist
  // (z. B. Geburtsdatum im Hub falsch eingetragen – der Import zeigt dann einen Hinweis).
  const mitJahrgang = namePasst.filter(
    (a) => !jahrgang || !a.geburtsdatum || Number(a.geburtsdatum.slice(0, 4)) === jahrgang,
  )
  if (mitJahrgang.length === 1) return mitJahrgang[0].id
  if (mitJahrgang.length === 0 && namePasst.length === 1) return namePasst[0].id
  return null
}

// ---------------------------------------------------------------------
// Wertungsklassen (wie beim DSV): Jugend I AK16 w/m, Jugend I AK17 w/m, Jugend II AK18/19 w/m
// ---------------------------------------------------------------------

/**
 * Wertungsklasse aus einer Altersklasse („AK18“, „Jugend II AK18/19 w“ …) und dem Geschlecht.
 * Ohne bekanntes Geschlecht bleibt ein vorhandenes „w“/„m“ am Ende stehen.
 */
export function wertungsklasse(ak: string | null, geschlecht: 'w' | 'm' | null | undefined): string | null {
  if (!ak) return null
  const roh = ak.trim()
  const vorhanden = roh.match(/\s([wm])$/)?.[1] as 'w' | 'm' | undefined
  const g = geschlecht ?? vorhanden ?? null
  const nr = Number(roh.match(/AK\s?(\d{2})/i)?.[1])
  let klasse: string
  if (nr === 16 || nr === 17) klasse = `Jugend I AK${nr}`
  else if (nr === 18 || nr === 19) klasse = 'Jugend II AK18/19'
  else if (nr) klasse = `AK${nr}`
  else klasse = roh.replace(/\s[wm]$/, '')
  return g ? `${klasse} ${g}` : klasse
}

/**
 * Testwettkampf: Platz, Teilnehmer, Laufrang und Rückstände je Wertungsklasse
 * (AK + Geschlecht) neu berechnen. Die Liste der Test-App wertet alle zusammen –
 * deshalb werden Platz und Rückstand aus der Liste verworfen.
 * Wird beim Import und auf der Wettkampfseite („Neu berechnen“) benutzt.
 * Gibt die Namen zurück, bei denen das Geschlecht fehlt.
 */
export function testWertungBerechnen(
  zeilen: { athlet_id: string | null; name?: string; werte: ErgebnisWerte }[],
  athleten: AthletZumAbgleich[],
): string[] {
  const ohneGeschlecht: string[] = []
  const gruppen = new Map<string, ErgebnisWerte[]>()
  for (const z of zeilen) {
    const a = athleten.find((x) => x.id === z.athlet_id)
    if (a && !a.geschlecht) ohneGeschlecht.push(`${a.vorname} ${a.nachname}`)
    const w = z.werte
    w.altersklasse = wertungsklasse(w.altersklasse, a?.geschlecht)
    // Werte aus der Gesamtliste verwerfen – werden je Klasse neu berechnet
    w.platz = null
    w.teilnehmer = null
    w.laufrang = null
    w.siegerzeit_s = null
    w.beste_laufzeit_s = null
    w.rueckstand_s = null
    w.rueckstand_prozent = null
    w.lauf_rueckstand_s = null
    w.lauf_rueckstand_prozent = null
    const k = w.altersklasse ?? '?'
    gruppen.set(k, [...(gruppen.get(k) ?? []), w])
  }
  for (const gruppe of gruppen.values()) {
    bezugswerteSetzen(gruppe)
    // Platz in der Klasse nach Gesamtzeit (gleiche Zeit = gleicher Platz)
    const imZiel = gruppe.filter((w) => w.status === 'Ziel' && w.gesamtzeit_s !== null)
    for (const w of imZiel) w.platz = 1 + imZiel.filter((x) => x.gesamtzeit_s! < w.gesamtzeit_s!).length
  }
  return ohneGeschlecht
}

/** Prozent mit 2 Nachkommastellen */
const prozent = (teil: number, ganzes: number) => Math.round((teil / ganzes) * 10000) / 100

/**
 * Bezugswerte innerhalb einer Gruppe (Altersklasse) berechnen:
 * Teilnehmer, Laufrang, Siegerzeit, beste Laufzeit, Rückstände (falls nicht in der Liste).
 * Laufrang/Lauf-Rückstand beruhen auf der Netto-Laufzeit, wenn vorhanden (Test-App),
 * sonst auf der offiziellen Laufzeit.
 */
function bezugswerteSetzen(gruppe: ErgebnisWerte[]) {
  const imZiel = gruppe.filter((w) => w.status === 'Ziel')
  const lauf = (w: ErgebnisWerte) => w.netto_laufzeit_s ?? w.laufzeit_s
  const gesamtzeiten = imZiel.map((w) => w.gesamtzeit_s).filter((z): z is number => z !== null)
  const laufzeiten = imZiel.map(lauf).filter((z): z is number => z !== null)
  const sieger = gesamtzeiten.length ? Math.min(...gesamtzeiten) : null
  const besteLauf = laufzeiten.length ? Math.min(...laufzeiten) : null

  for (const w of imZiel) {
    w.teilnehmer = imZiel.length
    w.siegerzeit_s = sieger
    w.beste_laufzeit_s = besteLauf
    const l = lauf(w)
    if (l !== null) {
      w.laufrang = 1 + laufzeiten.filter((z) => z < l).length
      if (besteLauf !== null) {
        w.lauf_rueckstand_s ??= runden(l - besteLauf)
        w.lauf_rueckstand_prozent ??= prozent(l - besteLauf, besteLauf)
      }
    }
    if (w.gesamtzeit_s !== null && sieger !== null) {
      w.rueckstand_s ??= runden(w.gesamtzeit_s - sieger)
      w.rueckstand_prozent ??= prozent(w.gesamtzeit_s - sieger, sieger)
    }
  }
}

// ---------------------------------------------------------------------
// Format 1: DSV-Deutschlandpokal
// ---------------------------------------------------------------------

type DpDatensatz = { name: string; vorname: string; nachname: string; jahrgang: number | null; werte: ErgebnisWerte }

function istDeutschlandpokal(zeilen: string[]) {
  return zeilen.some((z) => /Deutschlandpokal/i.test(z)) && zeilen.some((z) => /Endergebnis/i.test(z))
}

/** Zeilen, die auf jeder Seite wiederkehren (Kopf, Spaltentitel, Fuß) */
function istSeitenrahmen(z: string) {
  return (
    /Deutschlandpokal.*\|/.test(z) ||
    /\d{2}\.\d{2}\.\d{4}\s*-\s*Endergebnis/.test(z) ||
    /^Ran\b/.test(z) ||
    /^L S\b/.test(z) ||
    /^Erstellt am/.test(z) ||
    /Timing by/.test(z)
  )
}

/** Liest einen zusammengefügten Datensatz "1. 6 NACHNAME Vorname 2011 Verein … 0 2 19:15,8 …" */
function dpDatensatz(text: string, stationen: number): DpDatensatz | null {
  const kopf = text.match(/^(\d+)\.\s+(\d+)\s+(.*)$/)
  if (!kopf) return null
  const werte = leereWerte()
  werte.platz = Number(kopf[1])
  werte.startnummer = Number(kopf[2])

  // Name bis zum Jahrgang
  const mitJg = kopf[3].match(/^(.*?)\s((?:19|20)\d{2})\b\s*(.*)$/)
  const namensteil = mitJg ? mitJg[1] : kopf[3]
  const jahrgang = mitJg ? Number(mitJg[2]) : null
  const rest = mitJg ? mitJg[3] : ''

  // Nachname = führende Wörter in GROSSBUCHSTABEN, Vorname = der Rest
  const woerter = namensteil.split(/\s+/)
  const nachnameWoerter: string[] = []
  while (woerter.length > 1 && istVersal(woerter[0])) {
    nachnameWoerter.push(woerter.shift()!)
  }
  const nachname = nachnameWoerter.join(' ')
  const vorname = woerter.join(' ')

  // Ab dem ersten Zeitwert beginnen die Zeiten
  const tokens = rest.split(/\s+/).filter(Boolean)
  const ersteZeit = tokens.findIndex((t) => ZEIT.test(t))
  if (ersteZeit < 0) return null

  // Direkt davor: Fehler je Schießen (ganz am Ende der Zahlenkette), davor ggf. DP-Punkte
  const zahlenkette: number[] = []
  for (let i = ersteZeit - 1; i >= 0 && /^\d+$/.test(tokens[i]); i--) zahlenkette.unshift(Number(tokens[i]))
  if (zahlenkette.length >= stationen) {
    werte.fehler = zahlenkette.slice(zahlenkette.length - stationen)
    if (zahlenkette.length > stationen) werte.punkte = zahlenkette[zahlenkette.length - stationen - 1]
  }

  // Zeiten: [+Strafzeit] Laufzeit Gesamtzeit, dann Rückstände
  let i = ersteZeit
  if (tokens[i].startsWith('+')) werte.strafzeit_s = zeitZuSekunden(tokens[i++])
  werte.laufzeit_s = zeitZuSekunden(tokens[i++])
  werte.gesamtzeit_s = zeitZuSekunden(tokens[i++])

  // Rest: "(--|+Zeit) Zahl %" zweimal (Lauf-Rückstand, Gesamt-Rückstand), danach evtl. Punkte
  const hinten = tokens.slice(i).join(' ')
  const rueck = [...hinten.matchAll(/(--|\+[\d:.,]+)\s+([\d.]+)\s*%/g)]
  if (rueck[0]) {
    werte.lauf_rueckstand_s = rueck[0][1] === '--' ? 0 : zeitZuSekunden(rueck[0][1])
    werte.lauf_rueckstand_prozent = Number(rueck[0][2])
  }
  if (rueck[1]) {
    werte.rueckstand_s = rueck[1][1] === '--' ? 0 : zeitZuSekunden(rueck[1][1])
    werte.rueckstand_prozent = Number(rueck[1][2])
  }
  const punkteHinten = hinten.match(/%\s*(\d+)\s*$/)
  if (punkteHinten && werte.punkte === null) werte.punkte = Number(punkteHinten[1])

  return { name: `${nachname} ${vorname}`.trim(), vorname, nachname, jahrgang, werte }
}

function deutschlandpokal(zeilen: string[], dateiname: string, athleten: AthletZumAbgleich[]): Erkennung {
  const hinweise: string[] = []

  // --- Kopfdaten ---
  let datum = ''
  let artText = ''
  for (const z of zeilen) {
    const m = z.match(/(\d{2}\.\d{2}\.\d{4})\s*-\s*Endergebnis\s+(.+)$/)
    if (m) {
      datum = isoDatum(m[1])
      artText = m[2].trim()
      break
    }
  }
  const kopfzeile = zeilen.find((z) => /Deutschlandpokal.*\|/.test(z))
  const teile = kopfzeile?.split('|').map((t) => t.trim()) ?? []
  const name = (teile[0] ?? 'Deutschlandpokal').replace(/\s*Biathlon\s*$/i, '').trim()
  const ortRoh = teile[1] ?? null
  const ort = ortRoh ? ortRoh.replace(/^.*?Arena\s+/i, '').trim() || ortRoh : null
  if (!datum) hinweise.push('Datum nicht gefunden – bitte eintragen.')

  // --- Blöcke je Altersklasse ---
  const alle: DpDatensatz[] = []
  const gruppen: ErgebnisWerte[][] = []
  let auflage: string | null = null
  let aktuelleAk: string | null = null
  let akErwartet = false
  let gruppe: ErgebnisWerte[] = []
  let puffer: string | null = null
  let stationen = 2

  const pufferAbschliessen = () => {
    if (!puffer) return
    const d = dpDatensatz(puffer, stationen)
    if (d) {
      d.werte.altersklasse = aktuelleAk
      alle.push(d)
      gruppe.push(d.werte)
    }
    puffer = null
  }

  let imStatistikteil = false
  for (const z of zeilen) {
    if (istSeitenrahmen(z)) continue
    if (/^(DNS|DNF|DSQ)\b/.test(z)) imStatistikteil = true

    const block = z.match(/^(.*?),\s*[\d,.]+\s*km,\s*Auflage:\s*([a-zA-Z]+)\s*$/)
    if (block) {
      pufferAbschliessen()
      if (gruppe.length) gruppen.push(gruppe)
      gruppe = []
      auflage = block[2].toLowerCase()
      stationen = auflage.length
      aktuelleAk = null
      akErwartet = true
      imStatistikteil = false
      continue
    }
    if (imStatistikteil) continue

    if (/^\d+\.\s+\d+\s+\S/.test(z)) {
      pufferAbschliessen()
      puffer = z
      akErwartet = false
      continue
    }
    if (akErwartet && !puffer) {
      aktuelleAk = z.trim() // z. B. "Jugend I AK16 w"
      akErwartet = false
      continue
    }
    if (puffer) puffer += ' ' + z
  }
  pufferAbschliessen()
  if (gruppe.length) gruppen.push(gruppe)
  gruppen.forEach(bezugswerteSetzen)

  // --- Eigene Athlet/innen heraussuchen ---
  const ergebnis: ErkannteZeile[] = []
  for (const d of alle) {
    const id = zuordnen(athleten, d.vorname, d.nachname, d.jahrgang)
    if (!id) continue
    ergebnis.push({ name: d.name, athlet_id: id, werte: d.werte })
    const a = athleten.find((x) => x.id === id)
    const jgHub = a?.geburtsdatum ? Number(a.geburtsdatum.slice(0, 4)) : null
    if (d.jahrgang && jgHub && jgHub !== d.jahrgang)
      hinweise.push(`${d.name}: Jahrgang in der Liste ${d.jahrgang}, im Hub ${jgHub} – bitte Geburtsdatum prüfen.`)
  }

  // --- Nicht gestartet / nicht im Ziel / disqualifiziert (Statistikteil: "DNS 2 39 Vorname NACHNAME …") ---
  const statistik = zeilen.filter((z) => !istSeitenrahmen(z)).join(' ')
  for (const status of ['DNS', 'DNF', 'DSQ'] as ErgebnisStatus[]) {
    const abschnitt = statistik.match(new RegExp(`\\b${status}\\s+\\d+\\s+(.*?)(?=\\b(?:DNS|DNF|DSQ)\\b|$)`))
    if (!abschnitt) continue
    for (const m of abschnitt[1].matchAll(/(\d+)\s+([^\d#]+?)(?=\s+\d+\s|\s*$)/g)) {
      const woerter = m[2].trim().split(/\s+/)
      const nachnameW = woerter.filter(istVersal)
      const vornameW = woerter.filter((w) => !nachnameW.includes(w))
      if (!vornameW.length || !nachnameW.length) continue
      const id = zuordnen(athleten, vornameW.join(' '), nachnameW.join(' '), null)
      if (id && !ergebnis.some((e) => e.athlet_id === id)) {
        const werte = leereWerte()
        werte.status = status
        werte.startnummer = Number(m[1])
        ergebnis.push({ name: `${nachnameW.join(' ')} ${vornameW.join(' ')}`, athlet_id: id, werte })
      }
    }
  }

  if (alle.length === 0) hinweise.push('Keine Ergebniszeilen erkannt. Ist das wirklich eine Endergebnis-Liste?')
  else if (ergebnis.length === 0)
    hinweise.push(`${alle.length} Starter gelesen, aber keine eigenen Athlet/innen gefunden.`)

  return {
    format: 'Deutschlandpokal',
    meta: {
      datum,
      name,
      ort,
      art: artAusText(artText),
      untergrund: untergrundRaten(artText, datum),
      kategorie: 'Deutschlandpokal',
      auflage,
      quelle: `PDF Deutschlandpokal: ${dateiname}`,
    },
    zeilen: ergebnis,
    alleZeilenZeigen: false,
    hinweise,
  }
}

// ---------------------------------------------------------------------
// Format 2 + 3: Test-App (PDF und CSV, gleiche Spalten)
// ---------------------------------------------------------------------

/** Ordnet Spaltentitel ihren Feldern zu */
function spaltenZuordnen(titel: string[]) {
  const s = titel.map((t) => t.replace(/\*/g, '').trim().toLowerCase())
  return {
    platz: s.findIndex((t) => t === 'pl.' || t === 'pl' || t === 'platz'),
    name: s.findIndex((t) => t === 'name'),
    klasse: s.findIndex((t) => t === 'kl.' || t === 'kl' || t === 'klasse' || t === 'ak'),
    schiessen: s.map((t, i) => (t === 'l' || t === 's' ? i : -1)).filter((i) => i >= 0),
    auflage: s.filter((t) => t === 'l' || t === 's').join(''),
    schiesszeit: s.findIndex((t) => t.startsWith('schießz') || t.startsWith('schiessz')),
    runden: s.map((t, i) => (/^r\d+$/.test(t) ? i : -1)).filter((i) => i >= 0),
    netto: s.findIndex((t) => t === 'netto'),
    brutto: s.findIndex((t) => t === 'brutto' || t === 'laufzeit'),
    endzeit: s.findIndex((t) => t === 'endzeit' || t === 'zeit' || t === 'gesamtzeit'),
    rueckstand: s.findIndex((t) => t.startsWith('rückst') || t.startsWith('rueckst')),
  }
}

type Spalten = ReturnType<typeof spaltenZuordnen>

/** Eine Zeile (Zellen in Spaltenreihenfolge) in Ergebniswerte umwandeln */
function testZeile(zellen: (string | undefined)[], sp: Spalten): { name: string; werte: ErgebnisWerte } {
  const w = leereWerte()
  const zelle = (i: number) => (i >= 0 ? (zellen[i] ?? '').trim() : '')
  w.platz = Number.parseInt(zelle(sp.platz)) || null
  w.altersklasse = zelle(sp.klasse) || null
  if (sp.schiessen.length) w.fehler = sp.schiessen.map((i) => Number.parseInt(zelle(i)) || 0)
  w.schiesszeit_s = zeitZuSekunden(zelle(sp.schiesszeit))
  const runden = sp.runden.map((i) => zeitZuSekunden(zelle(i))).filter((z): z is number => z !== null)
  w.rundenzeiten_s = runden.length ? runden : null
  w.netto_laufzeit_s = zeitZuSekunden(zelle(sp.netto))
  w.laufzeit_s = zeitZuSekunden(zelle(sp.brutto))
  w.gesamtzeit_s = zeitZuSekunden(zelle(sp.endzeit)) ?? w.laufzeit_s
  const r = zelle(sp.rueckstand)
  w.rueckstand_s = r ? zeitZuSekunden(r) : null
  return { name: zelle(sp.name), werte: w }
}

function testMeta(text: string, dateiname: string): { datum: string; art: WettkampfArt } {
  const d = text.match(/(\d{2}\.\d{2}\.\d{4})/) ?? dateiname.match(/(\d{2}\.\d{2}\.\d{4})/)
  const iso = dateiname.match(/(\d{4}-\d{2}-\d{2})/)
  const datum = d ? isoDatum(d[1]) : iso ? iso[1] : ''
  return { datum, art: artAusText(text + ' ' + dateiname) }
}

function testAbschluss(
  format: Erkennung['format'],
  roh: { name: string; werte: ErgebnisWerte }[],
  sp: Spalten,
  meta: { datum: string; art: WettkampfArt },
  dateiname: string,
  athleten: AthletZumAbgleich[],
): Erkennung {
  const zeilen = roh.map((r) => {
    const teile = r.name.split(/\s+/)
    // "Vitus Reger" → Vor- + Nachname; "Malwina" → nur Vorname
    const id =
      zuordnen(athleten, teile[0], teile.length > 1 ? teile.slice(1).join(' ') : null, null) ??
      zuordnen(athleten, r.name, null, null)
    return { name: r.name, athlet_id: id, werte: r.werte }
  })
  // Platz/Rückstände je AK + Geschlecht (die Liste wertet alle zusammen)
  const ohneGeschlecht = testWertungBerechnen(zeilen, athleten)
  const hinweise: string[] = []
  if (!meta.datum) hinweise.push('Datum nicht gefunden – bitte eintragen.')
  if (ohneGeschlecht.length)
    hinweise.push(
      `Geschlecht fehlt im Kader bei: ${ohneGeschlecht.join(', ')} – diese werden ohne w/m-Trennung gewertet. Im Profil eintragen und neu berechnen.`,
    )
  const offen = zeilen.filter((z) => !z.athlet_id).length
  if (offen)
    hinweise.push(`${offen} Name(n) nicht eindeutig zugeordnet – bitte in der Tabelle auswählen oder weglassen.`)
  return {
    format,
    meta: {
      datum: meta.datum,
      name: `Testwettkampf ${meta.art === 'Sonstiges' ? '' : meta.art}`.trim(),
      ort: null,
      art: meta.art,
      untergrund: meta.datum ? untergrundRaten('', meta.datum) : 'Ski',
      kategorie: 'Testwettkampf',
      auflage: sp.auflage || null,
      quelle: `${format}: ${dateiname}`,
    },
    zeilen,
    alleZeilenZeigen: true,
    hinweise,
  }
}

function testAppPdf(zeilen: string[], dateiname: string, athleten: AthletZumAbgleich[]): Erkennung | null {
  const kopfIndex = zeilen.findIndex((z) => /^Pl\.?\s+Name\b/.test(z))
  if (kopfIndex < 0) return null
  const titel = zeilen[kopfIndex].split(/\s+/)
  const sp = spaltenZuordnen(titel)

  const roh: { name: string; werte: ErgebnisWerte }[] = []
  for (const z of zeilen.slice(kopfIndex + 1)) {
    if (!/^\d+\.\s/.test(z)) continue
    const tokens = z.split(/\s+/)
    // Name = Wörter zwischen Platz und erster Klasse (AK…) bzw. erster Zahl
    let ende = tokens.findIndex((t, i) => i > 0 && (/^AK\d/i.test(t) || /^[\d+:.,-]+$/.test(t)))
    if (ende < 0) ende = tokens.length
    const name = tokens.slice(1, ende).join(' ')
    // Zellen in Spaltenreihenfolge: Platz, Name, danach der Rest
    const zellen = [tokens[0], name, ...tokens.slice(ende)]
    // Spaltentitel enthalten "Name" als EIN Feld → Zellen passen 1:1, fehlende hinten bleiben leer
    roh.push(testZeile(zellen, sp))
  }
  if (!roh.length) return null
  return testAbschluss(
    'Test-App (PDF)',
    roh,
    sp,
    testMeta(zeilen.slice(0, kopfIndex + 1).join(' '), dateiname),
    dateiname,
    athleten,
  )
}

// ---------------------------------------------------------------------
// Öffentliche Funktionen
// ---------------------------------------------------------------------

/** Erkennt eine PDF anhand ihrer Textzeilen (siehe pdfText.ts) */
export function pdfErkennen(zeilen: string[], dateiname: string, athleten: AthletZumAbgleich[]): Erkennung {
  if (istDeutschlandpokal(zeilen)) return deutschlandpokal(zeilen, dateiname, athleten)
  const test = testAppPdf(zeilen, dateiname, athleten)
  if (test) return test
  throw new Error('Unbekanntes Format. Unterstützt: Deutschlandpokal-Endergebnis und Test-App-Ergebnis.')
}

/** Erkennt eine CSV der Test-App (Trennzeichen ; , oder Tab) */
export function csvErkennen(text: string, dateiname: string, athleten: AthletZumAbgleich[]): Erkennung {
  const zeilen = text
    .replace(/^﻿/, '')
    .split(/\r?\n/)
    .filter((z) => z.trim())
  const kopfIndex = zeilen.findIndex((z) => /(^|[;,\t])\s*"?Name"?\s*([;,\t]|$)/i.test(z))
  if (kopfIndex < 0) throw new Error('CSV ohne Spalte "Name" – Format nicht erkannt.')
  const trenner = [';', '\t', ','].find((t) => zeilen[kopfIndex].includes(t)) ?? ';'
  const zellenVon = (z: string) => z.split(trenner).map((c) => c.replace(/^"|"$/g, '').trim())

  const sp = spaltenZuordnen(zellenVon(zeilen[kopfIndex]))
  const roh = zeilen
    .slice(kopfIndex + 1)
    .map(zellenVon)
    .filter((c) => c[sp.name])
    .map((c) => testZeile(c, sp))
  if (!roh.length) throw new Error('CSV enthält keine Ergebniszeilen.')
  return testAbschluss(
    'Test-App (CSV)',
    roh,
    sp,
    testMeta(zeilen.slice(0, kopfIndex).join(' '), dateiname),
    dateiname,
    athleten,
  )
}
