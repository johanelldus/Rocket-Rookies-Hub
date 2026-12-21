import { bloeckeAusText } from './text'

/**
 * Formatierter Text einer Pressemitteilung (Spalte `text_format`).
 *
 * Der Editor (TipTap) speichert den Text als Baum aus Knoten, z. B.
 *   { type: 'paragraph', content: [{ type: 'text', text: 'Hallo', marks: [{ type: 'bold' }] }] }
 * Hier stehen die Umwandlungen vom/zum einfachen Textformat (siehe text.ts).
 */
export type PmKnoten = {
  type?: string
  attrs?: Record<string, unknown>
  text?: string
  marks?: { type: string; attrs?: Record<string, unknown> }[]
  content?: PmKnoten[]
}

/** Schriftgröße für Kleingedrucktes aus älteren PMs (alles nach "---") */
const KLEIN = '8pt'

/** Einfacher Text (ältere und importierte PMs) → Dokument für den Editor */
export function textZuDokument(text: string | null | undefined): PmKnoten {
  const content: PmKnoten[] = []
  // Block, aus dem der letzte Knoten stammt (Zeilen desselben Blocks gehören in einen Absatz)
  let offen: unknown = null
  for (const b of bloeckeAusText(text)) {
    const marks = b.klein ? [{ type: 'textStyle', attrs: { fontSize: KLEIN } }] : undefined
    const textKnoten = (t: string): PmKnoten => ({ type: 'text', text: t, ...(marks && { marks }) })

    if (b.art === 'trenner') content.push({ type: 'horizontalRule' })
    else if (b.art === 'ueberschrift')
      content.push({ type: 'heading', attrs: { level: 2 }, content: [textKnoten(b.text.replace(/\n/g, ' '))] })
    else {
      // Zeilen mit "•" werden eine Aufzählung, alle anderen ein Absatz mit Zeilenumbrüchen
      for (const z of b.text.split('\n').map((x) => x.trim())) {
        if (!z) continue
        const letzter = content[content.length - 1]
        const punkt = z.match(/^•\s*(.+)$/)
        if (punkt) {
          const li = { type: 'listItem', content: [{ type: 'paragraph', content: [textKnoten(punkt[1])] }] }
          if (letzter?.type === 'bulletList') letzter.content!.push(li)
          else content.push({ type: 'bulletList', content: [li] })
        } else if (letzter?.type === 'paragraph' && offen === b) {
          letzter.content!.push({ type: 'hardBreak' }, textKnoten(z))
        } else content.push({ type: 'paragraph', content: [textKnoten(z)] })
        offen = b
      }
    }
  }
  return { type: 'doc', content: content.length ? content : [{ type: 'paragraph' }] }
}

/** Reiner Text eines Knotens (Zeilenumbrüche bleiben erhalten) */
export function reinerText(k: PmKnoten): string {
  if (k.type === 'hardBreak') return '\n'
  return k.text ?? (k.content ?? []).map(reinerText).join('')
}

/** Text einer Tabellenzelle in einer Zeile (Absätze mit Leerzeichen getrennt) */
function zellenText(k: PmKnoten): string {
  const nurBloecke = k.content?.length && k.content.every((c) => c.content || c.type === 'paragraph')
  const t = nurBloecke ? k.content!.map(zellenText).join(' ') : reinerText(k)
  return t.replace(/\s+/g, ' ').trim()
}

/** Tabelle als Text: eine Zeile je Tabellenzeile, Zellen mit " | " getrennt */
function tabellenText(k: PmKnoten): string {
  return (k.content ?? [])
    .map((zeile) => (zeile.content ?? []).map(zellenText))
    .filter((zellen) => zellen.some(Boolean))
    .map((zellen) => zellen.join(' | '))
    .join('\n')
}

/** Dokument → einfacher Text (für Suche, Anreißer und „Text kopieren“) */
export function dokumentZuText(dokument: PmKnoten): string {
  const liste = (k: PmKnoten, tiefe = 0): string =>
    (k.content ?? [])
      .map((li, i) => {
        const zeichen = k.type === 'orderedList' ? `${i + 1}.` : '•'
        const teile = (li.content ?? []).map((c) => (c.type?.endsWith('List') ? liste(c, tiefe + 1) : reinerText(c)))
        return `${'  '.repeat(tiefe)}${zeichen} ${teile.join('\n')}`
      })
      .join('\n')

  return (dokument.content ?? [])
    .map((k) => {
      if (k.type === 'horizontalRule') return '---'
      if (k.type?.endsWith('List')) return liste(k)
      if (k.type === 'table') return tabellenText(k)
      const t = reinerText(k).trim()
      return k.type === 'heading' && t ? `## ${t}` : t
    })
    .filter(Boolean)
    .join('\n\n')
}
