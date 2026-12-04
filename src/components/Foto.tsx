import { useSignedUrl } from '../lib/dateien'

/** Athletenfoto aus dem privaten Bucket, sonst Initialen */
export function Foto({ pfad, name, groesse = 'h-12 w-12' }: { pfad: string | null; name: string; groesse?: string }) {
  const url = useSignedUrl('athleten-fotos', pfad)
  if (url) return <img src={url} alt={name} className={`${groesse} shrink-0 rounded-full object-cover`} />
  const initialen = name
    .split(' ')
    .map((t) => t[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
  return (
    <div className={`${groesse} flex shrink-0 items-center justify-center rounded-full bg-tuerkis/15 font-bold text-tuerkis-dunkel`}>
      {initialen}
    </div>
  )
}
