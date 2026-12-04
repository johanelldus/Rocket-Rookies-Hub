import { useState } from 'react'
import { useSignedUrl } from '../lib/dateien'

/**
 * Athletenfoto aus dem privaten Bucket.
 * Zeigt sofort die Initialen und blendet das Foto weich darüber ein, sobald es geladen ist.
 */
export function Foto({ pfad, name, groesse = 'h-12 w-12' }: { pfad: string | null; name: string; groesse?: string }) {
  const url = useSignedUrl('athleten-fotos', pfad)
  const [geladen, setGeladen] = useState(false)
  const initialen = name
    .split(' ')
    .map((t) => t[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  return (
    <div className={`${groesse} relative shrink-0 overflow-hidden rounded-full bg-tuerkis/15`}>
      <span className="absolute inset-0 flex items-center justify-center font-bold text-tuerkis-dunkel">
        {initialen}
      </span>
      {url && (
        <img
          src={url}
          alt={name}
          loading="lazy"
          decoding="async"
          onLoad={() => setGeladen(true)}
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-300 ${
            geladen ? 'opacity-100' : 'opacity-0'
          }`}
        />
      )}
    </div>
  )
}
