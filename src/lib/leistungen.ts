import { supabase } from './supabase'
import { dateiLoeschen } from './dateien'
import { LEISTUNG_STATUS, type LeistungStatus } from './typen'

/**
 * Erfüllungsquote = erledigte Leistungen / alle Leistungen.
 * Gibt null zurück, wenn es keine Leistungen gibt.
 */
export function erfuellungsquote(leistungen: { status: LeistungStatus }[]): number | null {
  if (leistungen.length === 0) return null
  const erledigt = leistungen.filter((l) => l.status === 'erledigt').length
  return erledigt / leistungen.length
}

/** Nächster Status beim Klick: offen → in Arbeit → erledigt → offen */
export function naechsterStatus(status: LeistungStatus): LeistungStatus {
  const i = LEISTUNG_STATUS.indexOf(status)
  return LEISTUNG_STATUS[(i + 1) % LEISTUNG_STATUS.length]
}

/** Heutiges Datum als ISO-String "2026-12-04" (lokale Zeit) */
export function heuteIso(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/**
 * Liefert die Pfade aller Nachweis-Dateien zu den angegebenen Verträgen.
 * Vor dem Löschen eines Vertrags/Partners aufrufen und die Dateien NACH dem
 * erfolgreichen Löschen in der Datenbank entfernen (die Datenbank löscht nur
 * die Zeilen, nicht die Dateien im Storage).
 */
export async function nachweisPfadeVonVertraegen(vertragIds: string[]): Promise<string[]> {
  if (vertragIds.length === 0) return []
  const { data } = await supabase.from('leistung').select('nachweis_pfad').in('vertrag_id', vertragIds)
  return (data ?? []).map((l) => l.nachweis_pfad).filter((p): p is string => !!p)
}

export async function nachweiseLoeschen(pfade: string[]) {
  for (const p of pfade) await dateiLoeschen('nachweise', p)
}
