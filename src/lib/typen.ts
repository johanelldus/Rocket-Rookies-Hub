import type { PmKnoten } from './presse/dokument'

// TypeScript-Typen passend zu supabase/migrations/0002_schema.sql.
// Bei Schema-Änderungen hier mitpflegen.

export const PARTNER_STUFEN = [
  { wert: 'Startschuss-Partner', betrag: 1500 },
  { wert: 'Loipenpartner', betrag: 3000 },
  { wert: 'Visierpartner', betrag: 5000 },
  { wert: 'Nullrunden-Partner', betrag: 10000 },
  { wert: 'Einzelpartner', betrag: null },
  { wert: 'Hauptsponsor', betrag: null },
] as const
export type PartnerStufe = (typeof PARTNER_STUFEN)[number]['wert']

export const PARTNER_STATUS = ['Interessent', 'in Verhandlung', 'aktiv', 'ausgelaufen'] as const
export type PartnerStatus = (typeof PARTNER_STATUS)[number]

export const VERTRAG_TYPEN = ['Hauptvertrag', 'Teilvertrag'] as const
export type VertragTyp = (typeof VERTRAG_TYPEN)[number]

/** Felder, die jede Tabelle hat */
type Basis = {
  id: string
  owner_id: string
  created_at: string
  updated_at: string
}

export type Partner = Basis & {
  name: string
  branche: string | null
  website: string | null
  logo_pfad: string | null
  stufe: PartnerStufe | null
  status: PartnerStatus
  notizen: string | null
}

export type PartnerKontakt = Basis & {
  partner_id: string
  name: string
  rolle: string | null
  email: string | null
  telefon: string | null
  ist_hauptkontakt: boolean
}

export type Vertrag = Basis & {
  partner_id: string
  typ: VertragTyp
  beginn: string | null // ISO-Datum "2026-01-31"
  ende: string | null
  kuendigungsfrist_tage: number | null
  volumen_geld: number | null
  volumen_sach: string | null
  verlaengerungsoption: boolean
  pdf_pfad: string | null
  notizen: string | null
}

/** Beschriftung einer Stufe inkl. Betrag, z. B. "Loipenpartner (3.000 €)" */
export function stufeLabel(stufe: PartnerStufe | null): string {
  if (!stufe) return '–'
  const eintrag = PARTNER_STUFEN.find((s) => s.wert === stufe)
  return eintrag?.betrag ? `${stufe} (${eintrag.betrag.toLocaleString('de-DE')} €)` : stufe
}

export const LEISTUNG_KATEGORIEN = [
  'Logo/Branding',
  'Social Media',
  'Presse/Website',
  'Event/Promo',
  'Athletenauftritt',
  'Reporting',
  'Sonstiges',
] as const
export type LeistungKategorie = (typeof LEISTUNG_KATEGORIEN)[number]

export const LEISTUNG_STATUS = ['offen', 'in Arbeit', 'erledigt'] as const
export type LeistungStatus = (typeof LEISTUNG_STATUS)[number]

/** Eine Leistung, die wir dem Sponsor vertraglich schulden */
export type Leistung = Basis & {
  vertrag_id: string
  partner_id: string
  titel: string
  kategorie: LeistungKategorie
  soll_anzahl: number
  ist_anzahl: number
  faellig_am: string | null
  status: LeistungStatus
  nachweis_pfad: string | null
  nachweis_link: string | null
  athlet_id: string | null
  notizen: string | null
}

/** Minimale Athletendaten für Auswahllisten */
export type AthletKurz = { id: string; vorname: string; nachname: string }

/** Was der Sponsor uns schuldet (Zahlung, Fahrzeug, Material …) */
export type GegenleistungSponsor = Basis & {
  vertrag_id: string
  was: string
  betrag: number | null
  faellig_am: string | null
  eingegangen: boolean
  notizen: string | null
}

export const ATHLET_KONTAKT_TYPEN = ['Athlet', 'Erziehungsberechtigte/r', 'Notfallkontakt'] as const
export type AthletKontaktTyp = (typeof ATHLET_KONTAKT_TYPEN)[number]

/** Athlet/in – bewusst ohne Gesundheitsdaten */
export type Athlet = Basis & {
  vorname: string
  nachname: string
  geburtsdatum: string | null
  geschlecht: 'w' | 'm' | null // für Wertungsklassen (AK + w/m), Migration 0011
  foto_pfad: string | null
  verein: string | null
  schule_ausbildung: string | null
  trainingsgruppe: string | null
  kaderstatus: string | null
  disziplin: string | null
  schiesshand: 'links' | 'rechts' | null
  groesse_bekleidung: string | null
  groesse_rennanzug: string | null
  bildrechte_einwilligung: boolean
  bildrechte_datum: string | null
  aktiv: boolean
  notizen: string | null
}

export type AthletKontakt = Basis & {
  athlet_id: string
  typ: AthletKontaktTyp
  name: string
  telefon: string | null
  email: string | null // bei Notfallkontakt immer leer (nur Name + Telefon)
  /** Nur bei Erziehungsberechtigten: ist zugleich Notfallkontakt */
  ist_notfallkontakt: boolean
}

/** Ist dieser Kontakt ein Notfallkontakt (eigener Eintrag oder Häkchen bei Erziehungsberechtigten)? */
export function istNotfallkontakt(k: { typ: AthletKontaktTyp; ist_notfallkontakt: boolean }): boolean {
  return k.typ === 'Notfallkontakt' || k.ist_notfallkontakt
}

// ---------------------------------------------------------------------
// Wettkämpfe (Migration 0008)
// ---------------------------------------------------------------------
export const WETTKAMPF_ARTEN = ['Sprint', 'Einzel', 'Kurzeinzel', 'Verfolgung', 'Massenstart', 'Supersprint', 'Sonstiges'] as const
export type WettkampfArt = (typeof WETTKAMPF_ARTEN)[number]

/** Ski = Winter; Skiroller und Cross = Sommer */
export const UNTERGRUENDE = ['Ski', 'Skiroller', 'Cross'] as const
export type Untergrund = (typeof UNTERGRUENDE)[number]

export const WETTKAMPF_KATEGORIEN = ['Deutschlandpokal', 'Alpencup', 'Testwettkampf', 'Sonstiges'] as const
export type WettkampfKategorie = (typeof WETTKAMPF_KATEGORIEN)[number]

export const ERGEBNIS_STATUS = ['Ziel', 'DNF', 'DNS', 'DSQ'] as const
export type ErgebnisStatus = (typeof ERGEBNIS_STATUS)[number]

export type Wettkampf = Basis & {
  datum: string
  name: string
  ort: string | null
  art: WettkampfArt
  untergrund: Untergrund
  kategorie: WettkampfKategorie
  auflage: string | null // z. B. "lsls"
  strafrunde_s: number | null
  quelle: string | null
  notizen: string | null
}

/** Alle Ergebnisfelder ohne Basis/IDs – so liefern es auch die Parser */
export type ErgebnisWerte = {
  altersklasse: string | null
  startnummer: number | null
  status: ErgebnisStatus
  platz: number | null
  teilnehmer: number | null
  fehler: number[] | null
  strafzeit_s: number | null
  laufzeit_s: number | null
  gesamtzeit_s: number | null
  rueckstand_s: number | null
  rueckstand_prozent: number | null
  lauf_rueckstand_s: number | null
  lauf_rueckstand_prozent: number | null
  laufrang: number | null
  punkte: number | null
  schiesszeit_s: number | null
  rundenzeiten_s: number[] | null
  netto_laufzeit_s: number | null
  siegerzeit_s: number | null
  beste_laufzeit_s: number | null
  notizen: string | null
}

export type WettkampfErgebnis = Basis &
  ErgebnisWerte & {
    wettkampf_id: string
    athlet_id: string
  }

export function istSommer(untergrund: Untergrund) {
  return untergrund !== 'Ski'
}

// ---------------------------------------------------------------------
// Presse (Migration 0009)
// ---------------------------------------------------------------------

/** Ablauf einer Pressemitteilung; alles vor „veröffentlicht“ steht im Redaktionsplan */
export const PM_STATUS = ['Idee', 'in Arbeit', 'zur Freigabe', 'geplant', 'veröffentlicht'] as const
export type PmStatus = (typeof PM_STATUS)[number]

export const MEDIUM_ARTEN = ['Print', 'Online', 'TV', 'Radio', 'Social Media', 'Sonstiges'] as const
export type MediumArt = (typeof MEDIUM_ARTEN)[number]

export type PresseOrdner = Basis & {
  name: string
  eltern_id: string | null
}

export type Pressemitteilung = Basis & {
  titel: string
  status: PmStatus
  anlass: string | null
  verantwortlich: string | null
  geplant_am: string | null
  veroeffentlicht_am: string | null
  ort: string | null
  autor: string | null
  text: string | null // reiner Text (Suche, Anreißer)
  text_format: PmKnoten | null // formatierter Text aus dem Editor (Migration 0012)
  ordner_id: string | null
  schlagworte: string | null
  quelle: string | null
  notizen: string | null
}

/** Vorlage für den PDF-Export – höchstens eine Zeile (Migration 0012) */
export type PresseVorlage = Basis & {
  fusstext: string | null
  logo_pfad: string | null
  schrift_normal_pfad: string | null
  schrift_fett_pfad: string | null
  schrift_kursiv_pfad: string | null
  schrift_fett_kursiv_pfad: string | null
}

export type Veroeffentlichung = Basis & {
  datum: string
  medium: string
  art: MediumArt
  titel: string | null
  journalist: string | null
  link: string | null
  nachweis_pfad: string | null
  pressemitteilung_id: string | null
  notizen: string | null
}

// ---------- Social & Web (Migration 0010) ----------

/** Eine Monatsauswertung eines Kanals; welche Werte es gibt, steht in src/lib/kanaele.ts */
export type KanalMonat = Basis & {
  kanal: string
  monat: string // immer der 1. des Monats, z. B. "2026-11-01"
  werte: Record<string, number | string | null>
  notizen: string | null
}
