import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import type { PresseVorlage as Vorlage } from '../../lib/typen'
import { dateiHochladen, dateiLoeschen, useSignedUrl } from '../../lib/dateien'
import { vorlageLaden } from '../../lib/presse/pdfExport'
import { logoAlsPng, schriftSchnitt } from '../../lib/presse/vorlagenDateien'
import { eingabe, Fehler, Karte, knopfPrimaer } from '../../components/Formular'
import { PresseNav } from './PresseBausteine'

type PfadFeld =
  'logo_pfad' | 'schrift_normal_pfad' | 'schrift_fett_pfad' | 'schrift_kursiv_pfad' | 'schrift_fett_kursiv_pfad'

const SCHRIFTEN: { feld: PfadFeld; label: string }[] = [
  { feld: 'schrift_normal_pfad', label: 'Normal' },
  { feld: 'schrift_fett_pfad', label: 'Fett' },
  { feld: 'schrift_kursiv_pfad', label: 'Kursiv' },
  { feld: 'schrift_fett_kursiv_pfad', label: 'Fett + kursiv' },
]

/** Vorlage für den PDF-Export: Fußtext, Sponsor-Logo, Schrift */
export function PresseVorlage() {
  const [vorlage, setVorlage] = useState<Vorlage | null>(null)
  const [fusstext, setFusstext] = useState('')
  const [geladen, setGeladen] = useState(false)
  const [laeuft, setLaeuft] = useState(false)
  const [fehler, setFehler] = useState<string | null>(null)
  const [meldung, setMeldung] = useState<string | null>(null)
  const logoUrl = useSignedUrl('vorlagen', vorlage?.logo_pfad)

  useEffect(() => {
    vorlageLaden()
      .then((v) => {
        setVorlage(v)
        setFusstext(v?.fusstext ?? '')
        setGeladen(true)
      })
      .catch((e: Error) => setFehler(e.message))
  }, [])

  /** Aktion ausführen und danach Erfolg oder Fehler anzeigen */
  async function ausfuehren(aktion: () => Promise<string>) {
    setFehler(null)
    setMeldung(null)
    setLaeuft(true)
    try {
      setMeldung(await aktion())
    } catch (e) {
      setFehler((e as Error).message)
    }
    setLaeuft(false)
  }

  /** Werte in der einen Vorlagen-Zeile speichern (beim ersten Mal anlegen) */
  async function speichern(werte: Partial<Vorlage>) {
    const { data, error } = vorlage
      ? await supabase.from('presse_vorlage').update(werte).eq('id', vorlage.id).select('*').single()
      : await supabase.from('presse_vorlage').insert(werte).select('*').single()
    if (error) throw new Error(error.message)
    setVorlage(data as Vorlage)
  }

  /** Dateien hochladen, Pfade speichern, danach die ersetzten Dateien löschen */
  async function dateienSpeichern(dateien: Partial<Record<PfadFeld, File>>) {
    const pfade: Partial<Record<PfadFeld, string>> = {}
    try {
      for (const [feld, datei] of Object.entries(dateien) as [PfadFeld, File][])
        pfade[feld] = await dateiHochladen('vorlagen', 'presse', datei)
      await speichern(pfade)
    } catch (e) {
      for (const pfad of Object.values(pfade)) await dateiLoeschen('vorlagen', pfad) // nichts Halbes liegen lassen
      throw e
    }
    for (const feld of Object.keys(pfade) as PfadFeld[]) await dateiLoeschen('vorlagen', vorlage?.[feld])
  }

  const fusstextSpeichern = () =>
    ausfuehren(async () => {
      await speichern({ fusstext: fusstext.trim() || null })
      return 'Fußtext gespeichert.'
    })

  const logoGewaehlt = (datei: File) =>
    ausfuehren(async () => {
      await dateienSpeichern({ logo_pfad: await logoAlsPng(datei) })
      return 'Logo gespeichert.'
    })

  const schriftenGewaehlt = (liste: File[]) =>
    ausfuehren(async () => {
      const dateien: Partial<Record<PfadFeld, File>> = {}
      for (const datei of liste) {
        const feld: PfadFeld = `schrift_${await schriftSchnitt(datei)}_pfad`
        const doppelt = dateien[feld]
        if (doppelt) {
          const schnitt = SCHRIFTEN.find((s) => s.feld === feld)?.label
          throw new Error(
            `„${doppelt.name}“ und „${datei.name}“ sind beide der Schnitt „${schnitt}“. ` +
              'Bitte je eine Datei für Normal, Fett, Kursiv und Fett + kursiv wählen. Es wurde nichts gespeichert.',
          )
        }
        // Browser kennen den Dateityp oft nicht – der Bucket erlaubt nur "font/ttf"
        dateien[feld] = new File([datei], datei.name, { type: 'font/ttf' })
      }
      await dateienSpeichern(dateien)
      return `${liste.length} Schriftdatei(en) gespeichert.`
    })

  const schriftVollstaendig = SCHRIFTEN.every((s) => vorlage?.[s.feld])

  return (
    <div className="space-y-4">
      <PresseNav />
      <h1 className="text-3xl">Vorlage für den Export</h1>
      <p className="text-sm text-gray-600">
        Gilt für jede Pressemitteilung, die als PDF exportiert wird. Das Rocket-Rookies-Logo oben rechts ist fest
        eingebaut.
      </p>
      <Fehler text={fehler} />
      {meldung && <p className="rounded bg-tuerkis/15 p-3 text-sm text-tuerkis-dunkel">{meldung}</p>}
      {!geladen && !fehler && <p className="text-gray-500">Lädt …</p>}

      {geladen && (
        <>
          <Karte titel="Fußtext">
            <p className="mb-2 text-sm text-gray-500">
              Kleiner Text am Ende der letzten Seite, z. B. die Beschreibung des Sponsors.
            </p>
            <textarea
              value={fusstext}
              onChange={(e) => setFusstext(e.target.value)}
              rows={8}
              aria-label="Fußtext"
              className={eingabe}
            />
            <button type="button" disabled={laeuft} onClick={fusstextSpeichern} className={`${knopfPrimaer} mt-2`}>
              Fußtext speichern
            </button>
          </Karte>

          <Karte titel="Sponsor-Logo (oben links)">
            {logoUrl ? (
              <img src={logoUrl} alt="Sponsor-Logo" className="mb-3 max-h-16 max-w-64 object-contain" />
            ) : (
              <p className="mb-2 text-sm text-gray-500">
                {vorlage?.logo_pfad ? 'Lädt …' : 'Noch kein Logo hochgeladen.'}
              </p>
            )}
            <input
              type="file"
              accept="image/png,image/jpeg"
              aria-label="Sponsor-Logo wählen"
              disabled={laeuft}
              onChange={(e) => {
                const datei = e.target.files?.[0]
                e.target.value = ''
                if (datei) logoGewaehlt(datei)
              }}
              className="block text-sm"
            />
            <p className="mt-1 text-xs text-gray-500">PNG (am besten mit durchsichtigem Hintergrund) oder JPG.</p>
          </Karte>

          <Karte titel="Schrift">
            <ul className="mb-3 flex flex-wrap gap-2 text-sm">
              {SCHRIFTEN.map((s) => (
                <li key={s.feld} className="rounded bg-gray-100 px-2 py-1">
                  {vorlage?.[s.feld] ? '✓' : '–'} {s.label}
                </li>
              ))}
            </ul>
            <input
              type="file"
              multiple
              accept=".ttf,.otf"
              aria-label="Schriftdateien wählen"
              disabled={laeuft}
              onChange={(e) => {
                const dateien = Array.from(e.target.files ?? []) // erst kopieren, dann zurücksetzen
                e.target.value = ''
                if (dateien.length) schriftenGewaehlt(dateien)
              }}
              className="block text-sm"
            />
            <p className="mt-1 text-xs text-gray-500">
              Alle vier Schriftdateien zusammen auswählen, sie werden automatisch zugeordnet.
              {!schriftVollstaendig && ' Bis alle vier da sind, nutzt der Export die Ersatzschrift DejaVu Sans.'}
            </p>
          </Karte>
        </>
      )}
    </div>
  )
}
