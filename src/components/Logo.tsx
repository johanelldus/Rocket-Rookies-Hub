import { useState } from 'react'
import { useSignedUrl } from '../lib/dateien'

/** Partner-Logo aus dem privaten Bucket; bis es geladen ist, stehen die Anfangsbuchstaben da. */
export function Logo({ pfad, name, groesse = 'h-10 w-10' }: { pfad: string | null; name: string; groesse?: string }) {
  const url = useSignedUrl('logos', pfad)
  const [geladen, setGeladen] = useState(false)

  return (
    <div className={`${groesse} relative shrink-0 overflow-hidden rounded bg-lila/10`}>
      <span className="absolute inset-0 flex items-center justify-center text-sm font-bold text-lila">
        {name.slice(0, 2).toUpperCase()}
      </span>
      {url && (
        <img
          src={url}
          alt={`Logo ${name}`}
          loading="lazy"
          decoding="async"
          onLoad={() => setGeladen(true)}
          className={`absolute inset-0 h-full w-full bg-white object-contain transition-opacity duration-300 ${
            geladen ? 'opacity-100' : 'opacity-0'
          }`}
        />
      )}
    </div>
  )
}
