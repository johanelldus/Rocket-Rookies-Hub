import type { ReactNode } from 'react'

// Gemeinsame CSS-Klassen, damit alle Formulare gleich aussehen.
export const eingabe =
  'mt-1 w-full rounded border border-gray-300 bg-white px-3 py-2 focus:border-tuerkis focus:outline-none'
export const knopfPrimaer =
  'inline-block rounded bg-schwarz px-4 py-2 font-bold uppercase tracking-wide text-white hover:bg-lila disabled:opacity-50'
export const knopfSekundaer =
  'inline-block rounded border border-schwarz bg-white px-4 py-2 font-bold uppercase tracking-wide hover:bg-gray-100'
export const knopfGefahr =
  'inline-block rounded border border-red-300 bg-white px-4 py-2 font-bold uppercase tracking-wide text-red-700 hover:bg-red-50'

/** Beschriftetes Formularfeld */
export function Feld({ label, children, breit }: { label: string; children: ReactNode; breit?: boolean }) {
  return (
    <label className={`block ${breit ? 'sm:col-span-2' : ''}`}>
      <span className="text-sm font-medium text-gray-700">{label}</span>
      {children}
    </label>
  )
}

/** Weiße Karte mit optionaler Überschrift und Aktion rechts */
export function Karte({ titel, aktion, children }: { titel?: string; aktion?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-lg bg-white p-4 shadow-sm">
      {(titel || aktion) && (
        <div className="mb-3 flex items-center justify-between gap-2">
          {titel && <h2 className="text-xl">{titel}</h2>}
          {aktion}
        </div>
      )}
      {children}
    </section>
  )
}

export function Fehler({ text }: { text: string | null }) {
  if (!text) return null
  return <p className="rounded bg-red-50 p-3 text-sm text-red-700">{text}</p>
}

/** Farbiges Etikett für Partner-Status */
export function StatusBadge({ status }: { status: string }) {
  const farben: Record<string, string> = {
    aktiv: 'bg-tuerkis/15 text-tuerkis-dunkel',
    'in Verhandlung': 'bg-amber-100 text-amber-800',
    Interessent: 'bg-lila/10 text-lila',
    ausgelaufen: 'bg-gray-200 text-gray-600',
  }
  return (
    <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${farben[status] ?? 'bg-gray-100'}`}>
      {status}
    </span>
  )
}
