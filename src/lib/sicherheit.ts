/**
 * Sicherheits-Helfer.
 *
 * Links, die aus Eingabefeldern stammen (Website, Nachweis-Link), dürfen nur
 * http(s) sein. Sonst könnte z. B. "javascript:…" beim Anklicken Code ausführen.
 */
export function sichererLink(url: string | null | undefined): string | null {
  if (!url) return null
  try {
    const u = new URL(url)
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : null
  } catch {
    return null
  }
}

/** Für Formulare: Fehlermeldung, wenn ein Link nicht mit http(s):// beginnt (sonst null) */
export function linkFehler(url: string): string | null {
  if (url.trim() === '') return null
  return sichererLink(url.trim()) ? null : 'Links müssen mit https:// oder http:// beginnen.'
}
