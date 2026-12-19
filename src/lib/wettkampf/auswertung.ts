import { istSommer, type Wettkampf, type WettkampfErgebnis } from '../typen'
import { aktuelleSaison } from '../saison'

/**
 * Auswertung der Wettkampfergebnisse – reine Rechenlogik, ohne Supabase.
 *
 * Kennzahlen (biathlon-typisch):
 * - Trefferquote gesamt / liegend / stehend (5 Schuss je Schießeinlage)
 * - Null-Fehler-Quote: Anteil der Schießeinlagen ohne Fehler
 * - Ø Rückstand in % auf den Sieger (Gesamtergebnis)
 * - Ø Lauf-Rückstand in % auf die beste Laufzeit (Laufleistung ohne Schießen)
 * - Ø Platz relativ (Platz / Teilnehmer, kleiner = besser) und Ø Laufrang relativ
 * - DP-Punkte (Summe)
 * - Ø Schießzeit (nur wenn erfasst, z. B. aus der Test-App)
 */

export const SCHUSS_PRO_EINLAGE = 5

export type ErgebnisVoll = WettkampfErgebnis & {
  wettkampf: Wettkampf
  athlet: { vorname: string; nachname: string; aktiv: boolean } | null
}

export type Jahreszeit = 'Winter' | 'Sommer'

/** Filter für die Auswertung: Saison + Jahreszeit, optional ohne Testwettkämpfe */
export type AuswertungsFilter = {
  saison: string // z. B. "2026/27"
  jahreszeit: Jahreszeit
  ohneTests: boolean
}

export const saisonVon = (iso: string) => aktuelleSaison(iso).name

export function filtern(liste: ErgebnisVoll[], f: AuswertungsFilter) {
  return liste.filter(
    (e) =>
      saisonVon(e.wettkampf.datum) === f.saison &&
      (f.jahreszeit === 'Sommer') === istSommer(e.wettkampf.untergrund) &&
      (!f.ohneTests || e.wettkampf.kategorie !== 'Testwettkampf'),
  )
}

/** Alle Saisons, in denen es Ergebnisse gibt (+ aktuelle), neueste zuerst */
export function saisonsAus(liste: ErgebnisVoll[]) {
  return [...new Set([aktuelleSaison().name, ...liste.map((e) => saisonVon(e.wettkampf.datum))])].sort().reverse()
}

/** Schießeinlagen eines Ergebnisses mit Stellung – nur wenn Fehler und Auflage zusammenpassen */
export function einlagen(e: ErgebnisVoll): { stellung: 'l' | 's'; fehler: number }[] {
  const auflage = e.wettkampf.auflage ?? ''
  if (!e.fehler || e.fehler.length === 0 || e.fehler.length !== auflage.length) return []
  return e.fehler.map((f, i) => ({ stellung: auflage[i] as 'l' | 's', fehler: f }))
}

/** Trefferquote eines einzelnen Rennens in % (oder null) */
export function trefferquoteRennen(e: ErgebnisVoll) {
  const ein = einlagen(e)
  if (ein.length === 0) return null
  const fehler = ein.reduce((s, x) => s + x.fehler, 0)
  return runden((1 - fehler / (ein.length * SCHUSS_PRO_EINLAGE)) * 100)
}

/** Gesamtfehler eines Rennens (oder null) */
export function fehlerSumme(e: ErgebnisVoll) {
  return e.fehler && e.fehler.length > 0 ? e.fehler.reduce((s, f) => s + f, 0) : null
}

export type Kennzahlen = {
  rennen: number // Starts mit Status "Ziel"
  starts: number // alle Starts inkl. DNF/DNS/DSQ
  treffer: number | null // %
  trefferLiegend: number | null
  trefferStehend: number | null
  schuss: number // Anzahl ausgewerteter Schüsse
  nullerQuote: number | null // % der Einlagen ohne Fehler
  rueckstand: number | null // Ø %
  laufRueckstand: number | null // Ø %
  platzRelativ: number | null // Ø % (Platz / Teilnehmer)
  laufrangRelativ: number | null // Ø %
  bestPlatz: number | null
  punkte: number | null // Summe DP-Punkte
  schiesszeit: number | null // Ø Sekunden
}

export function kennzahlen(liste: ErgebnisVoll[]): Kennzahlen {
  const imZiel = liste.filter((e) => e.status === 'Ziel')

  // Schießen: alle Einlagen zusammenzählen (auch bei DNF, soweit erfasst)
  let schussL = 0,
    fehlerL = 0,
    schussS = 0,
    fehlerS = 0,
    einlagenGesamt = 0,
    nuller = 0
  for (const e of liste) {
    for (const x of einlagen(e)) {
      einlagenGesamt++
      if (x.fehler === 0) nuller++
      if (x.stellung === 'l') {
        schussL += SCHUSS_PRO_EINLAGE
        fehlerL += x.fehler
      } else {
        schussS += SCHUSS_PRO_EINLAGE
        fehlerS += x.fehler
      }
    }
  }
  const quote = (schuss: number, fehler: number) => (schuss > 0 ? runden((1 - fehler / schuss) * 100) : null)

  const punkteListe = imZiel.filter((e) => e.punkte != null)

  return {
    rennen: imZiel.length,
    starts: liste.filter((e) => e.status !== 'DNS').length,
    treffer: quote(schussL + schussS, fehlerL + fehlerS),
    trefferLiegend: quote(schussL, fehlerL),
    trefferStehend: quote(schussS, fehlerS),
    schuss: schussL + schussS,
    nullerQuote: einlagenGesamt > 0 ? runden((nuller / einlagenGesamt) * 100) : null,
    rueckstand: mittel(imZiel.map((e) => e.rueckstand_prozent)),
    laufRueckstand: mittel(imZiel.map((e) => e.lauf_rueckstand_prozent)),
    platzRelativ: mittel(imZiel.map((e) => (e.platz && e.teilnehmer ? (e.platz / e.teilnehmer) * 100 : null))),
    laufrangRelativ: mittel(imZiel.map((e) => (e.laufrang && e.teilnehmer ? (e.laufrang / e.teilnehmer) * 100 : null))),
    bestPlatz: imZiel.reduce<number | null>(
      (b, e) => (e.platz != null && (b == null || e.platz < b) ? e.platz : b),
      null,
    ),
    punkte: punkteListe.length > 0 ? punkteListe.reduce((s, e) => s + (e.punkte ?? 0), 0) : null,
    schiesszeit: mittel(liste.map((e) => e.schiesszeit_s)),
  }
}

// ---------- Platzierungen (nur offizielle Winterwettkämpfe) ----------

/** Offizielle Winterwettkämpfe: auf Ski und kein Testwettkampf */
export function istOffiziellWinter(w: Wettkampf) {
  return !istSommer(w.untergrund) && w.kategorie !== 'Testwettkampf'
}

export type Platzierungen = {
  rennen: number // Rennen im Ziel mit Platz
  siege: number // Platz 1
  podien: number // Platz 1–3
  top6: number // Platz 1–6 (enthält die Podien)
  top10: number // Platz 1–10 (enthält Top 6)
}

/** Platzierungen zählen – Platz = Platz in der Altersklasse; nur Ergebnisse „Ziel“ */
export function platzierungen(liste: ErgebnisVoll[]): Platzierungen {
  const plaetze = liste.filter((e) => e.status === 'Ziel' && e.platz != null).map((e) => e.platz!)
  const bis = (n: number) => plaetze.filter((p) => p <= n).length
  return { rennen: plaetze.length, siege: bis(1), podien: bis(3), top6: bis(6), top10: bis(10) }
}

// ---------- Rückstand auf Platz 1 (einzelnes Rennen) ----------

/**
 * Rückstand Gesamtzeit auf den Sieger der Altersklasse in % –
 * gespeicherter Wert, sonst aus Gesamtzeit und Siegerzeit berechnet.
 */
export function rueckstandProzent(e: WettkampfErgebnis) {
  if (e.status !== 'Ziel') return null
  if (e.rueckstand_prozent != null) return e.rueckstand_prozent
  if (e.gesamtzeit_s == null || !e.siegerzeit_s) return null
  return runden(((e.gesamtzeit_s - e.siegerzeit_s) / e.siegerzeit_s) * 100)
}

/** Rückstand Laufzeit (netto, falls vorhanden) auf die beste Laufzeit der Altersklasse in % */
export function laufRueckstandProzent(e: WettkampfErgebnis) {
  if (e.status !== 'Ziel') return null
  if (e.lauf_rueckstand_prozent != null) return e.lauf_rueckstand_prozent
  const lauf = e.netto_laufzeit_s ?? e.laufzeit_s
  if (lauf == null || !e.beste_laufzeit_s) return null
  return runden(((lauf - e.beste_laufzeit_s) / e.beste_laufzeit_s) * 100)
}

/** Ergebnisse nach Athlet gruppieren */
export function nachAthlet(liste: ErgebnisVoll[]) {
  const map = new Map<string, ErgebnisVoll[]>()
  for (const e of liste) map.set(e.athlet_id, [...(map.get(e.athlet_id) ?? []), e])
  return map
}

/** Ergebnisse chronologisch (ältestes zuerst) */
export const chronologisch = (liste: ErgebnisVoll[]) =>
  [...liste].sort((a, b) => a.wettkampf.datum.localeCompare(b.wettkampf.datum))

function mittel(werte: (number | null)[]) {
  const z = werte.filter((w): w is number => w != null)
  return z.length > 0 ? runden(z.reduce((s, w) => s + w, 0) / z.length) : null
}

function runden(x: number) {
  return Math.round(x * 10) / 10
}

/** Zahl mit Komma, z. B. 83,5 */
export function zahl(x: number | null, einheit = '') {
  return x == null ? '–' : `${String(x).replace('.', ',')}${einheit}`
}
