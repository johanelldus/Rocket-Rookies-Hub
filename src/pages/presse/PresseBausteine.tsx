import { lazy, Suspense, type ComponentProps } from 'react'
import { NavLink } from 'react-router-dom'
import { bloeckeAusText } from '../../lib/presse/text'
import { PM_STATUS_FARBE } from '../../lib/presse/ordner'
import type { PmStatus } from '../../lib/typen'

// Der Editor ist groß und wird deshalb erst geladen, wenn er gebraucht wird
const EditorNachladen = lazy(() => import('./PmEditor').then((m) => ({ default: m.PmEditor })))

export function PmEditor(props: ComponentProps<typeof EditorNachladen>) {
  return (
    <Suspense fallback={<p className="text-gray-500">Lädt …</p>}>
      <EditorNachladen {...props} />
    </Suspense>
  )
}

/** Reiter oben im Pressebereich */
export function PresseNav() {
  const reiter = [
    { pfad: '/presse', label: 'Redaktionsplan', ende: true },
    { pfad: '/presse/archiv', label: 'Archiv', ende: false },
    { pfad: '/presse/reporting', label: 'Reporting', ende: false },
    { pfad: '/presse/vorlage', label: 'Vorlage', ende: false },
  ]
  return (
    <div>
      <p className="kicker">Presse</p>
      <div className="mt-1 flex gap-1 overflow-x-auto border-b border-gray-200">
        {reiter.map((r) => (
          <NavLink
            key={r.pfad}
            to={r.pfad}
            end={r.ende}
            className={({ isActive }) =>
              `whitespace-nowrap border-b-4 px-3 py-2 text-sm font-semibold uppercase tracking-wide ${
                isActive ? 'border-tuerkis text-lila' : 'border-transparent text-gray-500 hover:text-gray-900'
              }`
            }
          >
            {r.label}
          </NavLink>
        ))}
      </div>
    </div>
  )
}

/** Status-Etikett; mit onClick als Knopf „nächster Schritt“ */
export function PmStatusEtikett({ status, onClick }: { status: PmStatus; onClick?: () => void }) {
  const klasse = `inline-block whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-bold ${PM_STATUS_FARBE[status]}`
  if (!onClick) return <span className={klasse}>{status}</span>
  return (
    <button type="button" onClick={onClick} className={`${klasse} hover:opacity-80`} title="Klicken: nächster Schritt">
      {status} →
    </button>
  )
}

/**
 * Lesbare Darstellung des PM-Textes (Format siehe src/lib/presse/text.ts).
 * Kein HTML aus dem Text – nur Absätze, Zwischenüberschriften, Trennlinie.
 */
export function PmText({ text }: { text: string | null }) {
  const bloecke = bloeckeAusText(text)
  if (bloecke.length === 0) return <p className="text-sm text-gray-500">Noch kein Text.</p>
  return (
    <div className="max-w-2xl space-y-4">
      {bloecke.map((b, i) => {
        if (b.art === 'trenner') return <hr key={i} className="border-gray-200" />
        if (b.art === 'ueberschrift')
          return (
            <h3 key={i} className={b.klein ? 'text-sm' : 'pt-2 text-lg'}>
              {b.text}
            </h3>
          )
        return (
          <p key={i} className={`whitespace-pre-line ${b.klein ? 'text-xs text-gray-500' : 'text-[1.05rem]'}`}>
            {b.text}
          </p>
        )
      })}
    </div>
  )
}
