import type { Content, TableCell, TDocumentDefinitions } from 'pdfmake/interfaces'
import { sichererLink } from '../sicherheit'
import { reinerText, type PmKnoten } from './dokument'

/**
 * Aufbau der fertigen PM als PDF (reine Beschreibung für pdfmake, ohne Browser und Supabase).
 * Maße aus der Word-Vorlage übernommen, alle Angaben in Punkt (1 cm = 28,35 pt).
 */
const SEITE_BREITE = 595.28
const RAND = 71 // links/rechts 2,5 cm
const RAND_OBEN = 100 // Platz für die Logos, auf jeder Seite
const LOGO_UNTERKANTE = 71
const FUSS_ABSTAND_UNTEN = 40
export const STANDARD_GROESSE = 11
const TITEL_GROESSE = 16
const FUSS_GROESSE = 6
const ABSATZ_ABSTAND = 8
const TEXT_BREITE = SEITE_BREITE - 2 * RAND
const ZELLE_RAND = 5 // Abstand Text–Linie in Tabellen, links und rechts
const LINIE = 0.5

export type Bild = { dataUrl: string; breite: number; hoehe: number }
export type PdfVorlage = { fusstext: string | null; logoSponsor: Bild | null; logoTeam: Bild }

/** "14pt" → 14, "16px" → 12 */
function groesseInPunkt(wert: unknown): number | undefined {
  const m = String(wert ?? '').match(/^([\d.]+)(pt|px)$/)
  return m ? Number(m[1]) * (m[2] === 'px' ? 0.75 : 1) : undefined
}

/** Textstücke eines Absatzes mit Fett, Kursiv, Unterstrichen, Größe und Links */
function textStuecke(k: PmKnoten): Content[] {
  return (k.content ?? []).map((t) => {
    if (t.type === 'hardBreak') return { text: '\n' }
    const marks = t.marks ?? []
    const hat = (name: string) => marks.some((m) => m.type === name)
    const link = marks.find((m) => m.type === 'link')?.attrs?.href as string | undefined
    const ziel = link?.startsWith('mailto:') ? link : sichererLink(link)
    const groesse = groesseInPunkt(marks.find((m) => m.type === 'textStyle')?.attrs?.fontSize)
    return {
      text: t.text ?? '',
      ...(hat('bold') && { bold: true }),
      ...(hat('italic') && { italics: true }),
      ...((hat('underline') || ziel) && { decoration: 'underline' as const }),
      ...(groesse && { fontSize: groesse }),
      ...(ziel && { link: ziel }),
    }
  })
}

type Ausrichtung = 'left' | 'center' | 'right' | 'justify'

/**
 * Spaltenbreiten in Punkt. Im Editor verschobene Spalten haben eine feste Breite (Pixel),
 * alle übrigen teilen sich den Rest. Zu breite Tabellen werden auf die Textbreite verkleinert.
 */
function spaltenBreiten(ersteZeile: PmKnoten[], anzahl: number): number[] {
  const fest = ersteZeile.flatMap((z) => {
    const px = z.attrs?.colwidth as (number | null)[] | null | undefined
    return Array.from({ length: Number(z.attrs?.colspan ?? 1) }, (_, i) => (px?.[i] ? px[i]! * 0.75 : null))
  })
  const breiten = Array.from({ length: anzahl }, (_, i) => fest[i] ?? null)
  const offen = breiten.filter((b) => b === null).length
  const summe = breiten.reduce<number>((s, b) => s + (b ?? 0), 0)
  const rest = offen ? Math.max((TEXT_BREITE - summe) / offen, 40) : 0
  const faktor = Math.min(1, TEXT_BREITE / (summe + rest * offen))
  // pdfmake erwartet die Breite ohne Innenabstand und Linie
  return breiten.map((b) => Math.max((b ?? rest) * faktor - 2 * ZELLE_RAND - LINIE, 5))
}

function tabelleZuPdf(k: PmKnoten): Content {
  const zeilen = (k.content ?? []).map((z) => z.content ?? [])
  const spalten = Math.max(
    1,
    ...zeilen.slice(0, 1).map((z) => z.reduce((s, c) => s + Number(c.attrs?.colspan ?? 1), 0)),
  )

  // pdfmake braucht für jede von einer verbundenen Zelle verdeckte Stelle einen leeren Platzhalter
  const raster: (TableCell | undefined)[][] = zeilen.map(() => Array(spalten).fill(undefined))
  zeilen.forEach((zellen, r) => {
    for (const zelle of zellen) {
      const s = raster[r].indexOf(undefined)
      if (s < 0) break
      const colSpan = Math.min(Number(zelle.attrs?.colspan ?? 1), spalten - s)
      const rowSpan = Math.min(Number(zelle.attrs?.rowspan ?? 1), zeilen.length - r)
      for (let y = r; y < r + rowSpan; y++) for (let x = s; x < s + colSpan; x++) raster[y][x] = {}
      const inhalt = zelle.content ?? []
      raster[r][s] = {
        stack: inhalt.map((c, i) => knotenZuPdf(c, i < inhalt.length - 1 ? 3 : 0, true)),
        ...(colSpan > 1 && { colSpan }),
        ...(rowSpan > 1 && { rowSpan }),
        ...(zelle.type === 'tableHeader' && { bold: true, fillColor: '#eeeeee' }),
      }
    }
  })

  // Kopfzeile wiederholt sich, wenn die Tabelle auf der nächsten Seite weitergeht
  const mitKopf =
    zeilen.length > 1 && zeilen[0].every((c) => c.type === 'tableHeader' && Number(c.attrs?.rowspan ?? 1) === 1)
  return {
    table: {
      widths: spaltenBreiten(zeilen[0] ?? [], spalten),
      body: raster.map((z) => z.map((c) => c ?? {})),
      dontBreakRows: true,
      ...(mitKopf && { headerRows: 1, keepWithHeaderRows: 1 }),
    },
    layout: {
      hLineWidth: () => LINIE,
      vLineWidth: () => LINIE,
      hLineColor: () => '#999999',
      vLineColor: () => '#999999',
      paddingLeft: () => ZELLE_RAND,
      paddingRight: () => ZELLE_RAND,
      paddingTop: () => 3,
      paddingBottom: () => 3,
    },
    margin: [0, 2, 0, ABSATZ_ABSTAND + 2],
  }
}

/** Welches PDF-Element gehört zu welchem Knoten? (für seitenumbruecheLesen) */
const pdfElement = new WeakMap<PmKnoten, object>()

function knotenZuPdf(k: PmKnoten, abstandUnten = ABSATZ_ABSTAND, inZelle = false): Content {
  const element = elementBauen(k, abstandUnten, inZelle)
  pdfElement.set(k, element as object)
  return element
}

function elementBauen(k: PmKnoten, abstandUnten: number, inZelle: boolean): Content {
  const ausrichtung = k.attrs?.textAlign as Ausrichtung | null | undefined
  const stuecke = textStuecke(k)
  const abstand: [number, number, number, number] = [0, 0, 0, abstandUnten]
  switch (k.type) {
    case 'heading':
      return {
        text: stuecke,
        bold: true,
        alignment: ausrichtung ?? 'left',
        margin: abstand,
        ...(!inZelle && { headlineLevel: 1 }),
      }
    case 'bulletList':
    case 'orderedList': {
      const punkte = (k.content ?? []).map((li) => ({
        stack: (li.content ?? []).map((c) => knotenZuPdf(c, 3, inZelle)),
      }))
      return k.type === 'bulletList'
        ? { ul: punkte, margin: [0, 0, 0, 5] }
        : { ol: punkte, start: Number(k.attrs?.start ?? 1), margin: [0, 0, 0, 5] }
    }
    case 'table':
      return tabelleZuPdf(k)
    case 'horizontalRule':
      if (inZelle) return { text: '' } // wäre breiter als die Zelle
      return {
        canvas: [{ type: 'line', x1: 0, y1: 0, x2: TEXT_BREITE, y2: 0, lineWidth: 0.5, lineColor: '#999999' }],
        margin: abstand,
      }
    default:
      // Leerer Absatz = bewusste Leerzeile
      return {
        text: stuecke.length ? stuecke : ' ',
        alignment: ausrichtung ?? (inZelle ? 'left' : 'justify'),
        margin: abstand,
      }
  }
}

/**
 * Steht der Fußtext schon im Text (z. B. bei importierten PMs), würde er doppelt gedruckt.
 * Solche Absätze und eine übrig gebliebene Trennlinie am Ende weglassen.
 */
function ohneDoppeltenFusstext(knoten: PmKnoten[], fusstext: string | null): PmKnoten[] {
  const vereinfacht = (s: string) => s.replace(/[\s\-–]/g, '').toLowerCase()
  const fuss = vereinfacht(fusstext ?? '')
  const liste = knoten.filter((k) => {
    const t = vereinfacht(reinerText(k))
    return !(t.length >= 60 && fuss.includes(t.slice(0, 60)))
  })
  while (liste.length) {
    const letzter = liste[liste.length - 1]
    if (letzter.type !== 'horizontalRule' && reinerText(letzter).trim()) break
    liste.pop()
  }
  return liste
}

/** Logo auf Höchstmaß verkleinern (nie verzerren), Unterkante auf gleicher Höhe */
function logo(b: Bild, maxBreite: number, maxHoehe: number, rechts: boolean): Content {
  const faktor = Math.min(maxBreite / b.breite, maxHoehe / b.hoehe)
  const breite = b.breite * faktor
  return {
    image: b.dataUrl,
    width: breite,
    absolutePosition: { x: rechts ? SEITE_BREITE - RAND - breite : RAND, y: LOGO_UNTERKANTE - b.hoehe * faktor },
  }
}

export function pdfInhalt(titel: string, dokument: PmKnoten, vorlage: PdfVorlage): TDocumentDefinitions {
  const fusstext = vorlage.fusstext?.trim() || null
  // Höhe des Fußtexts großzügig schätzen (rund 130 Zeichen je Zeile), damit der Text ihn nie überdeckt
  const fussZeilen = (fusstext ?? '').split('\n').reduce((s, z) => s + Math.max(1, Math.ceil(z.length / 130)), 0)
  const fussHoehe = fusstext ? fussZeilen * 7.5 : 0

  return {
    pageSize: 'A4',
    pageMargins: [RAND, RAND_OBEN, RAND, FUSS_ABSTAND_UNTEN + fussHoehe + 16],
    info: { title: titel, author: 'Rocket Rookies' },
    defaultStyle: { font: 'PM', fontSize: STANDARD_GROESSE, lineHeight: 1.15 },
    header: () => [
      ...(vorlage.logoSponsor ? [logo(vorlage.logoSponsor, 170, 32, false)] : []),
      logo(vorlage.logoTeam, 145, 32, true),
    ],
    // Kleiner Text nur am Ende der letzten Seite
    footer: (seite, seiten) =>
      fusstext && seite === seiten
        ? { text: fusstext, fontSize: FUSS_GROESSE, lineHeight: 1, alignment: 'justify', margin: [RAND, 12, RAND, 0] }
        : null,
    content: [
      { text: titel, fontSize: TITEL_GROESSE, bold: true, alignment: 'left', margin: [0, 24, 0, 10] },
      ...ohneDoppeltenFusstext(dokument.content ?? [], fusstext).map((k) => knotenZuPdf(k)),
    ],
    // Zwischenüberschrift nicht allein unten auf der Seite stehen lassen
    pageBreakBefore: (knoten, abfragen) =>
      knoten.headlineLevel === 1 && abfragen.getFollowingNodesOnPage().length === 0,
  }
}

/** Seitenumbruch: vor Zeile `zeile` (0 = vor dem ganzen Block) von insgesamt `zeilen` beginnt Seite `seite` */
export type Umbruch = { block: number; zeile: number; zeilen: number; seite: number }

/** Alle Absätze, Überschriften und Trennlinien der Reihe nach, auch in Listen und Tabellen */
function bloeckeImDokument(k: PmKnoten): PmKnoten[] {
  if (k.type === 'paragraph' || k.type === 'heading' || k.type === 'horizontalRule') return [k]
  return (k.content ?? []).flatMap(bloeckeImDokument)
}

/**
 * Seitenumbrüche auslesen, nachdem pdfmake die PDF zu diesem Dokument aufgebaut hat:
 * pdfmake trägt dabei in jedes Element ein, auf welcher Seite seine Zeilen stehen (`positions`).
 */
export function seitenumbruecheLesen(dokument: PmKnoten): Umbruch[] {
  const umbrueche: Umbruch[] = []
  let seite = 1
  bloeckeImDokument(dokument).forEach((k, block) => {
    const element = pdfElement.get(k) as { positions?: { pageNumber: number }[] } | undefined
    const zeilen = element?.positions ?? [] // leer, wenn der Block nicht gedruckt wird (doppelter Fußtext)
    zeilen.forEach((z, zeile) => {
      if (z.pageNumber <= seite) return
      seite = z.pageNumber
      umbrueche.push({ block, zeile, zeilen: zeilen.length, seite })
    })
  })
  return umbrueche
}
