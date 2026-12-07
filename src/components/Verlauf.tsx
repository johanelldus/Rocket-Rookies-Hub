import { useEffect, useRef, useState } from 'react'

export type VerlaufPunkt = {
  kurz: string // Achsbeschriftung, z. B. "12.01."
  titel: string // Tooltip-Überschrift, z. B. "12.01.2027 · Sprint · Ruhpolding"
  wert: number
}

/**
 * Schlichtes Liniendiagramm (eigenes SVG, keine Bibliothek) für den Verlauf über die Rennen.
 * - eine Linie (Lila) mit Punkten, Rennen gleichmäßig verteilt
 * - optionale gestrichelte Bezugslinie (z. B. Ø Gruppe), direkt beschriftet
 * - Hover/Tippen zeigt den Wert
 */
export function Verlauf({
  punkte,
  einheit,
  referenz,
  referenzLabel = 'Ø Gruppe',
  yMin,
  yMax,
}: {
  punkte: VerlaufPunkt[]
  einheit: string
  referenz?: number | null
  referenzLabel?: string
  yMin?: number
  yMax?: number
}) {
  const box = useRef<HTMLDivElement>(null)
  const [breite, setBreite] = useState(600)
  const [aktiv, setAktiv] = useState<number | null>(null)

  // Breite an den Container anpassen, damit die Schrift nicht mitskaliert
  useEffect(() => {
    if (!box.current) return
    const beobachter = new ResizeObserver(([e]) => setBreite(Math.max(260, e.contentRect.width)))
    beobachter.observe(box.current)
    return () => beobachter.disconnect()
  }, [])

  if (punkte.length === 0) return <p className="text-sm text-gray-500">Keine Daten für diesen Zeitraum.</p>

  const hoehe = 200
  const rand = { oben: 12, rechts: 16, unten: 26, links: 40 }
  const innenB = breite - rand.links - rand.rechts
  const innenH = hoehe - rand.oben - rand.unten

  // Wertebereich: feste Grenzen, sonst aus den Daten (inkl. Bezugslinie) mit etwas Luft
  const alle = [...punkte.map((p) => p.wert), ...(referenz != null ? [referenz] : [])]
  let lo = yMin ?? Math.min(...alle)
  let hi = yMax ?? Math.max(...alle)
  const luft = Math.max((hi - lo) * 0.15, 0.5)
  if (yMin == null) lo = Math.max(0, lo - luft)
  if (yMax == null) hi = hi + luft
  // Grenzen auf runde Teilstriche legen, damit die Achse sauber endet
  const schritt = schrittweite(lo, hi)
  if (yMin == null) lo = Math.floor(lo / schritt) * schritt
  if (yMax == null) hi = Math.ceil(hi / schritt) * schritt
  const teilstriche = schritte(lo, hi, schritt)

  const x = (i: number) => rand.links + (punkte.length === 1 ? innenB / 2 : (i / (punkte.length - 1)) * innenB)
  const y = (w: number) => rand.oben + innenH - ((w - lo) / (hi - lo)) * innenH
  const linie = punkte.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(p.wert).toFixed(1)}`).join(' ')

  // Nur einige Rennen auf der x-Achse beschriften, damit nichts überlappt
  const jedes = Math.max(1, Math.ceil(punkte.length / Math.floor(innenB / 56)))
  const spalte = punkte.length === 1 ? innenB : innenB / (punkte.length - 1)
  const p = aktiv != null ? punkte[aktiv] : null

  return (
    <div ref={box} className="relative" onMouseLeave={() => setAktiv(null)}>
      <svg width={breite} height={hoehe} className="block" role="img" aria-label={`Verlauf in ${einheit}`}>
        {/* Raster + y-Achse */}
        {teilstriche.map((t) => (
          <g key={t}>
            <line x1={rand.links} x2={breite - rand.rechts} y1={y(t)} y2={y(t)} stroke="#e5e7eb" strokeWidth={1} />
            <text x={rand.links - 6} y={y(t) + 4} textAnchor="end" fontSize={12} fill="#6b7280">
              {t}
            </text>
          </g>
        ))}

        {/* Bezugslinie Gruppe */}
        {referenz != null && (
          <g>
            <line
              x1={rand.links}
              x2={breite - rand.rechts}
              y1={y(referenz)}
              y2={y(referenz)}
              stroke="#6b7280"
              strokeWidth={1.5}
              strokeDasharray="5 4"
            />
            <text x={breite - rand.rechts} y={y(referenz) - 5} textAnchor="end" fontSize={12} fill="#4b5563">
              {referenzLabel} {String(referenz).replace('.', ',')}
              {einheit}
            </text>
          </g>
        )}

        {/* Fadenkreuz */}
        {aktiv != null && (
          <line x1={x(aktiv)} x2={x(aktiv)} y1={rand.oben} y2={rand.oben + innenH} stroke="#9ca3af" strokeWidth={1} />
        )}

        {/* Linie + Punkte */}
        <path d={linie} fill="none" stroke="#664c9a" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {punkte.map((pt, i) => (
          <circle
            key={i}
            cx={x(i)}
            cy={y(pt.wert)}
            r={aktiv === i ? 5.5 : 4}
            fill="#664c9a"
            stroke="#fff"
            strokeWidth={2}
          />
        ))}

        {/* x-Achse */}
        {punkte.map((pt, i) =>
          i % jedes === 0 || i === punkte.length - 1 ? (
            <text key={i} x={x(i)} y={hoehe - 6} textAnchor="middle" fontSize={12} fill="#6b7280">
              {pt.kurz}
            </text>
          ) : null,
        )}

        {/* Unsichtbare Trefferflächen – breiter als die Punkte */}
        {punkte.map((_, i) => (
          <rect
            key={i}
            x={x(i) - spalte / 2}
            y={0}
            width={spalte}
            height={hoehe}
            fill="transparent"
            onMouseEnter={() => setAktiv(i)}
            onClick={() => setAktiv(i)}
          />
        ))}
      </svg>

      {/* Tooltip */}
      {p && aktiv != null && (
        <div
          className="pointer-events-none absolute top-0 z-10 rounded bg-schwarz px-2 py-1 text-xs text-white shadow"
          style={{
            left: Math.min(Math.max(x(aktiv) - 80, 0), breite - 160),
            width: 160,
          }}
        >
          <div className="text-gray-300">{p.titel}</div>
          <div className="text-sm font-bold">
            {String(p.wert).replace('.', ',')}
            {einheit}
          </div>
        </div>
      )}
    </div>
  )
}

/** Runde Schrittweite (1, 2, 2,5, 5 × 10^n) für etwa 4–5 Abschnitte */
function schrittweite(lo: number, hi: number) {
  const spanne = hi - lo || 1
  const basis = 10 ** Math.floor(Math.log10(spanne / 4))
  return [1, 2, 2.5, 5, 10].map((m) => m * basis).find((s) => spanne / s <= 5) ?? basis * 10
}

/** Teilstriche von lo bis hi im Abstand schritt */
function schritte(lo: number, hi: number, schritt: number) {
  const erg: number[] = []
  for (let t = Math.ceil(lo / schritt - 1e-9) * schritt; t <= hi + 1e-9; t += schritt) erg.push(Math.round(t * 100) / 100)
  return erg
}
