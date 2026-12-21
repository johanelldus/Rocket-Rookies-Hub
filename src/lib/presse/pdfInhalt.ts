import type { Content, TDocumentDefinitions } from 'pdfmake/interfaces'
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

function knotenZuPdf(k: PmKnoten, abstandUnten = ABSATZ_ABSTAND): Content {
  const ausrichtung = k.attrs?.textAlign as Ausrichtung | null | undefined
  const stuecke = textStuecke(k)
  const abstand: [number, number, number, number] = [0, 0, 0, abstandUnten]
  switch (k.type) {
    case 'heading':
      return { text: stuecke, bold: true, alignment: ausrichtung ?? 'left', margin: abstand, headlineLevel: 1 }
    case 'bulletList':
    case 'orderedList': {
      const punkte = (k.content ?? []).map((li) => ({ stack: (li.content ?? []).map((c) => knotenZuPdf(c, 3)) }))
      return k.type === 'bulletList'
        ? { ul: punkte, margin: [0, 0, 0, 5] }
        : { ol: punkte, start: Number(k.attrs?.start ?? 1), margin: [0, 0, 0, 5] }
    }
    case 'horizontalRule':
      return {
        canvas: [
          { type: 'line', x1: 0, y1: 0, x2: SEITE_BREITE - 2 * RAND, y2: 0, lineWidth: 0.5, lineColor: '#999999' },
        ],
        margin: abstand,
      }
    default:
      // Leerer Absatz = bewusste Leerzeile
      return { text: stuecke.length ? stuecke : ' ', alignment: ausrichtung ?? 'justify', margin: abstand }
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
