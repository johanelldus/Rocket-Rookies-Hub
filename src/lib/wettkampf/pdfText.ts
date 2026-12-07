import { zeilenAusStuecken, type TextStueck } from './zeilen'

/**
 * Liest alle Textzeilen einer PDF – komplett im Browser, die Datei verlässt den Rechner nicht.
 * pdf.js wird erst hier geladen (dynamischer Import), damit der Rest der App klein bleibt.
 */
export async function pdfZeilenLesen(datei: File): Promise<string[]> {
  const pdfjs = await import('pdfjs-dist')
  const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default

  // pdf.js 6 nutzt kein eval mehr → passt zur Content-Security-Policy
  const ladeAuftrag = pdfjs.getDocument({ data: new Uint8Array(await datei.arrayBuffer()) })
  const pdf = await ladeAuftrag.promise

  const zeilen: string[] = []
  for (let s = 1; s <= pdf.numPages; s++) {
    const seite = await pdf.getPage(s)
    const inhalt = await seite.getTextContent()
    zeilen.push(...zeilenAusStuecken(inhalt.items as TextStueck[]))
  }
  await ladeAuftrag.destroy()
  return zeilen
}
