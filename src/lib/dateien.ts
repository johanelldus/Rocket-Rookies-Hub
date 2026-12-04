import { useEffect, useState } from 'react'
import { supabase } from './supabase'

export type Bucket = 'logos' | 'vertraege' | 'nachweise' | 'athleten-fotos'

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

/** React-Hook: liefert die Signed URL zu einem Pfad (oder null). */
export function useSignedUrl(bucket: Bucket, pfad: string | null | undefined) {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    let aktiv = true
    if (!pfad) {
      setUrl(null)
      return
    }
    signedUrl(bucket, pfad).then((u) => aktiv && setUrl(u))
    return () => {
      aktiv = false
    }
  }, [bucket, pfad])
  return url
}

/** Öffnet eine private Datei in einem neuen Tab. */
export async function dateiOeffnen(bucket: Bucket, pfad: string) {
  // Tab sofort öffnen (sonst blockiert der Popup-Blocker nach dem await)
  const tab = window.open('', '_blank')
  const url = await signedUrl(bucket, pfad, 300)
  if (tab && url) tab.location.href = url
  else tab?.close()
}
