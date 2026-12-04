import type { Ampel } from '../lib/athleten'

const FARBE: Record<Ampel, string> = { gruen: 'bg-tuerkis', gelb: 'bg-amber-400', rot: 'bg-red-500' }
const TEXT: Record<Ampel, string> = { gruen: 'Vollständig', gelb: 'Angaben fehlen', rot: 'Wichtige Angaben fehlen' }

export function AmpelPunkt({ ampel, mitText }: { ampel: Ampel; mitText?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1.5" title={TEXT[ampel]}>
      <span className={`inline-block h-3 w-3 rounded-full ${FARBE[ampel]}`} />
      {mitText && <span className="text-sm">{TEXT[ampel]}</span>}
    </span>
  )
}
