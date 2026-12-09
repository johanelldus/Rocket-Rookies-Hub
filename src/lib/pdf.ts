/**
 * PDF komplett im Browser öffnen (pdf.js) – die Datei verlässt den Rechner nicht.
 * pdf.js wird erst hier geladen (dynamischer Import), damit der Rest der App klein bleibt.
 * Genutzt vom Wettkampf-Import (wettkampf/pdfText.ts) und vom Presse-Import (presse/pdfStuecke.ts).
 */
export async function pdfSeitenLesen<T>(
  datei: File,
  jeSeite: (inhalt: { items: unknown[] }, seite: number) => T[],
): Promise<T[]> {
  const pdfjs = await import('pdfjs-dist')
  const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default

  // pdf.js 6 nutzt kein eval mehr → passt zur Content-Security-Policy
  const ladeAuftrag = pdfjs.getDocument({ data: new Uint8Array(await datei.arrayBuffer()) })
  try {
    const pdf = await ladeAuftrag.promise
    const ergebnis: T[] = []
    for (let s = 1; s <= pdf.numPages; s++) {
      const seite = await pdf.getPage(s)
      ergebnis.push(...jeSeite(await seite.getTextContent(), s))
    }
    return ergebnis
  } finally {
    await ladeAuftrag.destroy()
  }
}
