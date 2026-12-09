/**
 * Textformat der Pressemitteilungen – bewusst ganz einfach, damit man es
 * auch im normalen Textfeld bearbeiten kann:
 *
 *   Leerzeile           → neuer Absatz
 *   einfacher Umbruch   → Zeilenumbruch im Absatz (z. B. Aufzählung mit •)
 *   ## Überschrift      → Zwischenüberschrift
 *   ---                 → Trennlinie; alles danach wird klein angezeigt
 *                         (z. B. Ort/Datum, „Über das Elldus Resort“)
 *
 * Angezeigt wird es in <PmText> (src/pages/presse/PresseBausteine.tsx) – ohne HTML,
 * React kümmert sich ums Escaping.
 */

export type Block = { art: 'absatz' | 'ueberschrift' | 'trenner'; text: string; klein: boolean }

export function bloeckeAusText(text: string | null | undefined): Block[] {
  if (!text) return []
  const bloecke: Block[] = []
  let klein = false
  for (const roh of text.replace(/\r\n/g, '\n').split(/\n\s*\n/)) {
    const teil = roh.trim()
    if (!teil) continue
    // Ein "---" kann auch direkt an einem Absatz kleben
    const stuecke = teil.split(/^---\s*$/m)
    stuecke.forEach((s, i) => {
      if (i > 0) {
        bloecke.push({ art: 'trenner', text: '', klein })
        klein = true
      }
      const t = s.trim()
      if (!t) return
      if (t.startsWith('## ')) bloecke.push({ art: 'ueberschrift', text: t.slice(3).trim(), klein })
      else bloecke.push({ art: 'absatz', text: t, klein })
    })
  }
  return bloecke
}

/** Kurzer Anreißer für Listen: erster Absatz, gekürzt */
export function anreisser(text: string | null | undefined, laenge = 180) {
  const erster = bloeckeAusText(text).find((b) => b.art === 'absatz')?.text ?? ''
  const einzeilig = erster.replace(/\s+/g, ' ')
  return einzeilig.length > laenge ? `${einzeilig.slice(0, laenge).replace(/\s+\S*$/, '')} …` : einzeilig
}
