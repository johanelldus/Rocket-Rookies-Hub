import { useSignedUrl } from '../lib/dateien'

/** Zeigt das Partner-Logo aus dem privaten Bucket, sonst die Anfangsbuchstaben. */
export function Logo({ pfad, name, groesse = 'h-10 w-10' }: { pfad: string | null; name: string; groesse?: string }) {
  const url = useSignedUrl('logos', pfad)
  if (url) {
    return <img src={url} alt={`Logo ${name}`} className={`${groesse} shrink-0 rounded bg-white object-contain`} />
  }
  return (
    <div
      className={`${groesse} flex shrink-0 items-center justify-center rounded bg-lila/10 text-sm font-bold text-lila`}
    >
      {name.slice(0, 2).toUpperCase()}
    </div>
  )
}
