/** Hilfen für die Dateien der Export-Vorlage (Logo und Schriften) */

/** Logo als PNG, höchstens 1600 px breit (die PDF-Bibliothek kann kein WebP) */
export async function logoAlsPng(datei: File, maxBreite = 1600): Promise<File> {
  const bild = await createImageBitmap(datei).catch(() => {
    throw new Error('Das Bild konnte nicht gelesen werden. Bitte PNG oder JPG wählen.')
  })
  const faktor = Math.min(1, maxBreite / bild.width)
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bild.width * faktor)
  canvas.height = Math.round(bild.height * faktor)
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(bild, 0, 0, canvas.width, canvas.height)
  bild.close()
  const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/png'))
  if (!blob) throw new Error('Das Bild konnte nicht umgewandelt werden.')
  return new File([blob], 'logo.png', { type: 'image/png' })
}

export type Schnitt = 'normal' | 'fett' | 'kursiv' | 'fett_kursiv'

/**
 * Erkennt den Schriftschnitt aus der Schriftdatei selbst (nicht aus dem Dateinamen):
 * In der Tabelle "head" steht bei Byte 44 das Feld macStyle (Bit 0 = fett, Bit 1 = kursiv).
 */
export async function schriftSchnitt(datei: File): Promise<Schnitt> {
  const v = new DataView(await datei.arrayBuffer())
  const ungueltig = new Error(`„${datei.name}“ ist keine gültige Schriftdatei (.ttf oder .otf).`)
  if (v.byteLength < 12) throw ungueltig
  const kennung = v.getUint32(0)
  if (kennung !== 0x00010000 && kennung !== 0x4f54544f /* "OTTO" */) throw ungueltig

  const anzahlTabellen = v.getUint16(4)
  for (let i = 0; i < anzahlTabellen; i++) {
    const eintrag = 12 + i * 16
    if (eintrag + 16 > v.byteLength) break
    if (v.getUint32(eintrag) !== 0x68656164 /* "head" */) continue
    const head = v.getUint32(eintrag + 8)
    if (head + 46 > v.byteLength) break
    const stil = v.getUint16(head + 44) & 3
    return (['normal', 'fett', 'kursiv', 'fett_kursiv'] as const)[stil]
  }
  throw ungueltig
}
