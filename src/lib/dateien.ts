import { useEffect, useState } from 'react'
import { supabase } from './supabase'

export type Bucket = 'logos' | 'vertraege' | 'nachweise' | 'athleten-fotos' | 'vorlagen'

/**
 * Lädt eine Datei in einen privaten Bucket hoch und gibt den Pfad zurück.
 * Pfad-Konvention (wichtig für die Storage-Policies): "<user-id>/<ordner>/<zufall>-<dateiname>"
 */
export async function dateiHochladen(bucket: Bucket, ordner: string, datei: File): Promise<string> {
  const { data } = await supabase.auth.getUser()
  if (!data.user) throw new Error('Nicht angemeldet')

  const sichererName = datei.name.replace(/[^a-zA-Z0-9._-]/g, '_')
  const pfad = `${data.user.id}/${ordner}/${crypto.randomUUID()}-${sichererName}`

  const { error } = await supabase.storage.from(bucket).upload(pfad, datei)
  if (error) throw new Error(`Upload fehlgeschlagen: ${error.message}`)
  return pfad
}

/** Löscht eine Datei (Fehler werden ignoriert, z. B. wenn sie schon weg ist). */
export async function dateiLoeschen(bucket: Bucket, pfad: string | null | undefined) {
  if (pfad) await supabase.storage.from(bucket).remove([pfad])
}

/** Erzeugt einen zeitlich begrenzten Link (Standard: 1 Stunde) auf eine private Datei. */
export async function signedUrl(bucket: Bucket, pfad: string, sekunden = 3600): Promise<string | null> {
  const { data } = await supabase.storage.from(bucket).createSignedUrl(pfad, sekunden)
  return data?.signedUrl ?? null
}

// ---------------------------------------------------------------------
// Signed URLs für Bilder (Logos, Fotos): gebündelt + zwischengespeichert
//
// 1. Bündeln: Alle Bilder, die im selben Moment angefragt werden (z. B. 17
//    Kacheln), bekommen ihre Links in EINER Anfrage an Supabase.
// 2. Zwischenspeichern: Links gelten 6 Stunden und werden im Speicher und im
//    sessionStorage gemerkt. Gleicher Link → der Browser nimmt das Bild aus
//    seinem Cache, statt es neu herunterzuladen.
// ---------------------------------------------------------------------
const GUELTIGKEIT_SEK = 6 * 60 * 60
const PUFFER_MS = 30 * 60 * 1000 // 30 Min. vor Ablauf neu holen
const SPEICHER_SCHLUESSEL = 'rr-hub-signed-urls'

type CacheEintrag = { url: string; bis: number }
const cache = new Map<string, CacheEintrag>(
  Object.entries(JSON.parse(sessionStorage.getItem(SPEICHER_SCHLUESSEL) ?? '{}') as Record<string, CacheEintrag>),
)
const schluessel = (bucket: Bucket, pfad: string) => `${bucket}/${pfad}`

function ausCache(bucket: Bucket, pfad: string): string | null {
  const e = cache.get(schluessel(bucket, pfad))
  return e && e.bis - PUFFER_MS > Date.now() ? e.url : null
}

// Warteschlange: bucket → pfad → wartende Komponenten
const warteschlange = new Map<Bucket, Map<string, ((url: string | null) => void)[]>>()
let geplant = false

function gebuendeltAnfragen(bucket: Bucket, pfad: string): Promise<string | null> {
  return new Promise((fertig) => {
    if (!warteschlange.has(bucket)) warteschlange.set(bucket, new Map())
    const pfade = warteschlange.get(bucket)!
    pfade.set(pfad, [...(pfade.get(pfad) ?? []), fertig])
    if (!geplant) {
      geplant = true
      setTimeout(abarbeiten, 0) // erst sammeln, dann eine Anfrage pro Bucket
    }
  })
}

async function abarbeiten() {
  geplant = false
  const auftraege = [...warteschlange.entries()]
  warteschlange.clear()

  for (const [bucket, pfade] of auftraege) {
    const { data } = await supabase.storage.from(bucket).createSignedUrls([...pfade.keys()], GUELTIGKEIT_SEK)
    const bis = Date.now() + GUELTIGKEIT_SEK * 1000
    for (const [pfad, wartende] of pfade) {
      const url = data?.find((d) => d.path === pfad)?.signedUrl ?? null
      if (url) cache.set(schluessel(bucket, pfad), { url, bis })
      wartende.forEach((f) => f(url))
    }
  }
  sessionStorage.setItem(SPEICHER_SCHLUESSEL, JSON.stringify(Object.fromEntries(cache)))
}

/** Beim Abmelden aufrufen: gemerkte Bild-Links vergessen */
export function bildLinksVergessen() {
  cache.clear()
  sessionStorage.removeItem(SPEICHER_SCHLUESSEL)
}

/** React-Hook: liefert die Signed URL zu einem Bild (oder null, solange sie lädt). */
export function useSignedUrl(bucket: Bucket, pfad: string | null | undefined) {
  // Liegt der Link schon im Cache, ist er sofort da (kein Flackern)
  const [url, setUrl] = useState<string | null>(() => (pfad ? ausCache(bucket, pfad) : null))
  useEffect(() => {
    let aktiv = true
    if (!pfad) {
      setUrl(null)
      return
    }
    const gemerkt = ausCache(bucket, pfad)
    if (gemerkt) setUrl(gemerkt)
    else gebuendeltAnfragen(bucket, pfad).then((u) => aktiv && setUrl(u))
    return () => {
      aktiv = false
    }
  }, [bucket, pfad])
  return url
}

/**
 * Verkleinert ein Bild vor dem Upload im Browser (längste Kante max. `maxKante` px, WebP).
 * Spart Speicher und macht Kacheln schnell. SVGs und kleine Bilder bleiben unverändert.
 */
export async function bildVerkleinern(datei: File, maxKante = 512): Promise<File> {
  if (datei.type === 'image/svg+xml') return datei
  const bild = await createImageBitmap(datei) // berücksichtigt die Drehung aus Handyfotos
  const faktor = Math.min(1, maxKante / Math.max(bild.width, bild.height))
  if (faktor === 1 && datei.size < 200 * 1024) return datei

  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bild.width * faktor)
  canvas.height = Math.round(bild.height * faktor)
  canvas.getContext('2d')!.drawImage(bild, 0, 0, canvas.width, canvas.height)
  bild.close()

  const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/webp', 0.85))
  if (!blob) return datei
  const name = datei.name.replace(/\.[^.]+$/, '') + '.webp'
  return new File([blob], name, { type: 'image/webp' })
}

/** Öffnet eine private Datei in einem neuen Tab. */
export async function dateiOeffnen(bucket: Bucket, pfad: string) {
  // Tab sofort öffnen (sonst blockiert der Popup-Blocker nach dem await)
  const tab = window.open('', '_blank')
  if (tab) tab.opener = null // neuer Tab darf nicht auf die App zugreifen
  const url = await signedUrl(bucket, pfad, 300)
  if (tab && url) tab.location.href = url
  else tab?.close()
}
