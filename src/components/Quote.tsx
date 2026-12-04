import { erfuellungsquote } from '../lib/leistungen'
import type { LeistungStatus } from '../lib/typen'

/** Fortschrittsbalken mit "x/y erledigt (z %)" */
export function Quote({ leistungen, kompakt }: { leistungen: { status: LeistungStatus }[]; kompakt?: boolean }) {
  const quote = erfuellungsquote(leistungen)
  if (quote === null) return kompakt ? null : <span className="text-sm text-gray-500">Keine Leistungen</span>

  const prozent = Math.round(quote * 100)
  const erledigt = leistungen.filter((l) => l.status === 'erledigt').length
  const farbe = prozent >= 80 ? 'bg-tuerkis' : prozent >= 40 ? 'bg-amber-400' : 'bg-red-400'

  return (
    <div className={kompakt ? 'w-24' : 'w-full max-w-xs'} title={`${erledigt} von ${leistungen.length} Leistungen erledigt`}>
      <div className="h-2 overflow-hidden rounded-full bg-gray-200">
        <div className={`h-full ${farbe}`} style={{ width: `${prozent}%` }} />
      </div>
      <p className="mt-0.5 text-xs text-gray-600">
        {kompakt ? `${prozent} % erfüllt` : `${erledigt}/${leistungen.length} erledigt (${prozent} %)`}
      </p>
    </div>
  )
}
