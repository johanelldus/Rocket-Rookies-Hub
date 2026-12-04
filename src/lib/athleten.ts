import { istNotfallkontakt, type Athlet, type AthletKontaktTyp } from './typen'
import { heuteIso } from './leistungen'

/** Alter in vollen Jahren (oder null ohne Geburtsdatum) */
export function alter(geburtsdatum: string | null): number | null {
  if (!geburtsdatum) return null
  const heute = heuteIso()
  let jahre = Number(heute.slice(0, 4)) - Number(geburtsdatum.slice(0, 4))
  if (heute.slice(5) < geburtsdatum.slice(5, 10)) jahre-- // Geburtstag dieses Jahr noch nicht erreicht
  return jahre
}

/** Jahrgang, z. B. 2010 */
export function jahrgang(geburtsdatum: string | null): number | null {
  return geburtsdatum ? Number(geburtsdatum.slice(0, 4)) : null
}

export type Ampel = 'gruen' | 'gelb' | 'rot'

/**
 * Vollständigkeits-Ampel eines Profils.
 *   rot  = wichtige Angaben fehlen (Geburtsdatum, Notfallkontakt,
 *          Erziehungsberechtigte bei Minderjährigen, Bildrechte) oder Ausweis abgelaufen
 *   gelb = sonstige organisatorische Angaben fehlen
 *   grün = alles da
 * Hier anpassen, wenn andere Felder Pflicht werden sollen.
 */
export function vollstaendigkeit(
  a: Athlet,
  kontakte: { typ: AthletKontaktTyp; ist_notfallkontakt: boolean }[],
): { ampel: Ampel; kritisch: string[]; fehlend: string[] } {
  const kritisch: string[] = []
  const fehlend: string[] = []

  if (!a.geburtsdatum) kritisch.push('Geburtsdatum')
  if (!kontakte.some(istNotfallkontakt)) kritisch.push('Notfallkontakt')
  const a18 = alter(a.geburtsdatum)
  if (a18 !== null && a18 < 18 && !kontakte.some((k) => k.typ === 'Erziehungsberechtigte/r')) {
    kritisch.push('Erziehungsberechtigte/r')
  }
  if (!a.bildrechte_einwilligung) kritisch.push('Bildrechte-Einwilligung')
  if (a.ausweis_gueltig_bis && a.ausweis_gueltig_bis < heuteIso()) kritisch.push('Ausweis abgelaufen')

  if (!a.foto_pfad) fehlend.push('Foto')
  if (!a.verein) fehlend.push('Verein')
  if (!a.trainingsgruppe) fehlend.push('Trainingsgruppe')
  if (!a.kaderstatus) fehlend.push('Kaderstatus')
  if (!a.lizenznummer) fehlend.push('Lizenznummer')
  if (!a.groesse_bekleidung) fehlend.push('Größe Bekleidung')
  if (!a.groesse_rennanzug) fehlend.push('Größe Rennanzug')
  if (!a.ausweis_gueltig_bis) fehlend.push('Ausweis gültig bis')

  const ampel: Ampel = kritisch.length ? 'rot' : fehlend.length ? 'gelb' : 'gruen'
  return { ampel, kritisch, fehlend }
}

/** Vorschläge für Freitextfelder (werden um vorhandene Werte ergänzt) */
export const VORSCHLAEGE_KADER = ['OK', 'PK', 'NK1', 'NK2', 'Landeskader', 'kein Kader']
export const VORSCHLAEGE_DISZIPLIN = ['Biathlon', 'Skilanglauf']
