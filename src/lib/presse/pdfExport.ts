import { supabase } from '../supabase'
import type { Pressemitteilung, PresseVorlage } from '../typen'
import logoTeamUrl from '../../assets/marke/wortmarke-zweizeilig-schwarz.png'
import dejavuNormal from 'dejavu-fonts-ttf/ttf/DejaVuSans.ttf?url'
import dejavuFett from 'dejavu-fonts-ttf/ttf/DejaVuSans-Bold.ttf?url'
import dejavuKursiv from 'dejavu-fonts-ttf/ttf/DejaVuSans-Oblique.ttf?url'
import dejavuFettKursiv from 'dejavu-fonts-ttf/ttf/DejaVuSans-BoldOblique.ttf?url'
import { textZuDokument, type PmKnoten } from './dokument'
import { pdfInhalt, seitenumbruecheLesen, type Bild, type Umbruch } from './pdfInhalt'

/**
 * Pressemitteilung als fertige PDF erzeugen.
 * Läuft komplett im Browser; die PDF-Bibliothek (pdfmake) wird erst bei Bedarf geladen.
 */

/** Die eine Vorlage laden (null = noch nicht angelegt) */
export async function vorlageLaden(): Promise<PresseVorlage | null> {
  const { data, error } = await supabase.from('presse_vorlage').select('*').maybeSingle()
  if (error) throw new Error(error.message)
  return data as PresseVorlage | null
}

/** Pfade der vier Schriftschnitte – oder null, wenn nicht alle da sind (sonst wäre die Schrift gemischt) */
function eigeneSchrift(v: PresseVorlage | null): string[] | null {
  const pfade = [v?.schrift_normal_pfad, v?.schrift_fett_pfad, v?.schrift_kursiv_pfad, v?.schrift_fett_kursiv_pfad]
  return pfade.every((p): p is string => !!p) ? pfade : null
}

/** Was fehlt noch in der Vorlage? (für Hinweise) */
export function vorlageLuecken(v: PresseVorlage | null): string[] {
  const luecken: string[] = []
  if (!v?.logo_pfad) luecken.push('Sponsor-Logo')
  if (!v?.fusstext?.trim()) luecken.push('Fußtext')
  if (!eigeneSchrift(v)) luecken.push('Schriftdateien (bis dahin DejaVu Sans)')
  return luecken
}

async function ausSpeicher(pfad: string): Promise<Blob> {
  const { data, error } = await supabase.storage.from('vorlagen').download(pfad)
  if (error) throw new Error(`Datei der Vorlage konnte nicht geladen werden: ${error.message}`)
  return data
}

async function ausApp(url: string): Promise<Blob> {
  const antwort = await fetch(url)
  if (!antwort.ok) throw new Error('Eine Datei der App konnte nicht geladen werden.')
  return antwort.blob()
}

function alsDataUrl(blob: Blob): Promise<string> {
  return new Promise((ok, fehler) => {
    const leser = new FileReader()
    leser.onload = () => ok(leser.result as string)
    leser.onerror = () => fehler(new Error('Datei konnte nicht gelesen werden.'))
    leser.readAsDataURL(blob)
  })
}

async function alsBild(blob: Blob): Promise<Bild> {
  const bild = await createImageBitmap(blob)
  const { width: breite, height: hoehe } = bild
  bild.close()
  return { dataUrl: await alsDataUrl(blob), breite, hoehe }
}

const alsBase64 = async (blob: Blob) => (await alsDataUrl(blob)).split(',')[1]

/** PDF-Bibliothek mit Schrift, Logos und Fußtext aus der Vorlage */
export type PdfWerkzeug = Awaited<ReturnType<typeof pdfWerkzeugLaden>>

export async function pdfWerkzeugLaden() {
  const [{ default: pdfMake }, v] = await Promise.all([import('pdfmake/build/pdfmake'), vorlageLaden()])

  const schriften =
    eigeneSchrift(v)?.map(ausSpeicher) ?? [dejavuNormal, dejavuFett, dejavuKursiv, dejavuFettKursiv].map(ausApp)
  const [logoTeam, logoSponsor, dateien] = await Promise.all([
    ausApp(logoTeamUrl).then(alsBild),
    v?.logo_pfad ? ausSpeicher(v.logo_pfad).then(alsBild) : null,
    Promise.all(schriften.map((s) => s.then(alsBase64))),
  ])

  const namen = ['normal.ttf', 'fett.ttf', 'kursiv.ttf', 'fettkursiv.ttf']
  pdfMake.addVirtualFileSystem(Object.fromEntries(namen.map((n, i) => [n, dateien[i]])))
  pdfMake.addFonts({ PM: { normal: namen[0], bold: namen[1], italics: namen[2], bolditalics: namen[3] } })

  return { pdfMake, vorlage: { fusstext: v?.fusstext ?? null, logoSponsor, logoTeam } }
}

export async function pmAlsPdf(pm: Pressemitteilung): Promise<Blob> {
  const { pdfMake, vorlage } = await pdfWerkzeugLaden()
  return pdfMake.createPdf(pdfInhalt(pm.titel, pm.text_format ?? textZuDokument(pm.text), vorlage)).getBlob()
}

/** Wo enden die Seiten? Baut die PDF nur auf, ohne die Datei zu schreiben (für den Editor) */
export async function seitenumbrueche(w: PdfWerkzeug, titel: string, dokument: PmKnoten): Promise<Umbruch[]> {
  await w.pdfMake.createPdf(pdfInhalt(titel || ' ', dokument, w.vorlage)).getStream()
  return seitenumbruecheLesen(dokument)
}

/** z. B. "PM_Rocket-Rookies-beenden-Schneelehrgang.pdf" */
export function pdfDateiname(titel: string) {
  const name = titel
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .slice(0, 80)
    .replace(/^-+|-+$/g, '')
  return `PM_${name || 'Pressemitteilung'}.pdf`
}
