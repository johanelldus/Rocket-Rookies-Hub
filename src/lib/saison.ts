import { heuteIso } from './leistungen'

/**
 * Saison = 1. Mai bis 30. April des Folgejahres (z. B. "2026/27").
 * Hier ändern, falls die Saison anders definiert werden soll.
 */
const SAISON_START_MONAT = 5 // Mai

export function aktuelleSaison(heute = heuteIso()) {
  const jahr = Number(heute.slice(0, 4))
  const monat = Number(heute.slice(5, 7))
  const startJahr = monat >= SAISON_START_MONAT ? jahr : jahr - 1
  const mm = String(SAISON_START_MONAT).padStart(2, '0')
  const start = `${startJahr}-${mm}-01`
  // Ende = Tag vor dem nächsten Saisonstart
  const naechsterStart = new Date(Date.UTC(startJahr + 1, SAISON_START_MONAT - 1, 1))
  const ende = new Date(naechsterStart.getTime() - 86_400_000).toISOString().slice(0, 10)
  return {
    start,
    ende,
    name: `${startJahr}/${String(startJahr + 1).slice(2)}`,
  }
}

/** Überschneidet sich ein Zeitraum (offene Enden erlaubt) mit der Saison? */
export function beruehrtSaison(beginn: string | null, ende: string | null, saison = aktuelleSaison()) {
  return (!beginn || beginn <= saison.ende) && (!ende || ende >= saison.start)
}
