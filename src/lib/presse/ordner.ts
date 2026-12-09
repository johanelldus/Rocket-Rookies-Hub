import { PM_STATUS, type PmStatus, type PresseOrdner } from '../typen'

/**
 * Hilfen für den Pressebereich: Ordnerbaum und Status.
 * Reine Logik, ohne Supabase.
 */

export type OrdnerKnoten = PresseOrdner & { kinder: OrdnerKnoten[]; tiefe: number }

/** Baut aus der flachen Ordnerliste einen Baum (alphabetisch sortiert) */
export function ordnerBaum(ordner: PresseOrdner[]): OrdnerKnoten[] {
  const knoten = new Map(ordner.map((o) => [o.id, { ...o, kinder: [] as OrdnerKnoten[], tiefe: 0 }]))
  const wurzeln: OrdnerKnoten[] = []
  for (const k of knoten.values()) {
    const eltern = k.eltern_id ? knoten.get(k.eltern_id) : undefined
    if (eltern) eltern.kinder.push(k)
    else wurzeln.push(k)
  }
  const sortieren = (liste: OrdnerKnoten[], tiefe: number) => {
    liste.sort((a, b) => a.name.localeCompare(b.name, 'de', { numeric: true }))
    for (const k of liste) {
      k.tiefe = tiefe
      sortieren(k.kinder, tiefe + 1)
    }
  }
  sortieren(wurzeln, 0)
  return wurzeln
}

/** Baum als flache Liste in Anzeigereihenfolge (für Auswahllisten) */
export function ordnerFlach(baum: OrdnerKnoten[]): OrdnerKnoten[] {
  return baum.flatMap((k) => [k, ...ordnerFlach(k.kinder)])
}

/** Vollständiger Pfad, z. B. "Saison 2026/27 › Deutschlandpokal" */
export function ordnerPfad(ordner: PresseOrdner[], id: string | null): string {
  const teile: string[] = []
  let aktuell = ordner.find((o) => o.id === id)
  while (aktuell && teile.length < 20) {
    teile.unshift(aktuell.name)
    aktuell = ordner.find((o) => o.id === aktuell!.eltern_id)
  }
  return teile.join(' › ')
}

/** IDs eines Ordners und aller Unterordner */
export function mitUnterordnern(ordner: PresseOrdner[], id: string): Set<string> {
  const ids = new Set([id])
  let gewachsen = true
  while (gewachsen) {
    gewachsen = false
    for (const o of ordner) {
      if (o.eltern_id && ids.has(o.eltern_id) && !ids.has(o.id)) {
        ids.add(o.id)
        gewachsen = true
      }
    }
  }
  return ids
}

/** Nächster Schritt im Ablauf (bleibt bei „veröffentlicht“ stehen) */
export function naechsterPmStatus(status: PmStatus): PmStatus {
  const i = PM_STATUS.indexOf(status)
  return PM_STATUS[Math.min(i + 1, PM_STATUS.length - 1)]
}

export const PM_STATUS_FARBE: Record<PmStatus, string> = {
  Idee: 'bg-gray-100 text-gray-700 border-gray-300',
  'in Arbeit': 'bg-amber-100 text-amber-800 border-amber-300',
  'zur Freigabe': 'bg-lila/10 text-lila border-lila/40',
  geplant: 'bg-tuerkis/15 text-tuerkis-dunkel border-tuerkis/40',
  veröffentlicht: 'bg-schwarz text-white border-schwarz',
}
