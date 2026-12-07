import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { PARTNER_STATUS, PARTNER_STUFEN, type Partner } from '../../lib/typen'
import { leerZuNull } from '../../lib/format'
import { bildVerkleinern, dateiHochladen, dateiLoeschen } from '../../lib/dateien'
import { eingabe, Feld, Fehler, Karte, knopfPrimaer, knopfSekundaer } from '../../components/Formular'
import { Logo } from '../../components/Logo'
import { linkFehler } from '../../lib/sicherheit'

/** Formular zum Anlegen (/partner/neu) und Bearbeiten (/partner/:id/bearbeiten) */
export function PartnerFormular() {
  const { id } = useParams()
  const navigate = useNavigate()
  const istNeu = !id

  const [name, setName] = useState('')
  const [branche, setBranche] = useState('')
  const [website, setWebsite] = useState('')
  const [stufe, setStufe] = useState('')
  const [status, setStatus] = useState<string>('Interessent')
  const [notizen, setNotizen] = useState('')
  const [logoPfad, setLogoPfad] = useState<string | null>(null)
  const [neuesLogo, setNeuesLogo] = useState<File | null>(null)
  const [logoEntfernen, setLogoEntfernen] = useState(false)

  const [fehler, setFehler] = useState<string | null>(null)
  const [speichert, setSpeichert] = useState(false)

  // Beim Bearbeiten: vorhandene Daten laden
  useEffect(() => {
    if (istNeu) return
    supabase
      .from('partner')
      .select('*')
      .eq('id', id)
      .single()
      .then(({ data, error }) => {
        if (error) return setFehler(error.message)
        const p = data as Partner
        setName(p.name)
        setBranche(p.branche ?? '')
        setWebsite(p.website ?? '')
        setStufe(p.stufe ?? '')
        setStatus(p.status)
        setNotizen(p.notizen ?? '')
        setLogoPfad(p.logo_pfad)
      })
  }, [id, istNeu])

  async function speichern(e: FormEvent) {
    e.preventDefault()
    setSpeichert(true)
    setFehler(null)
    try {
      const fehlerLink = linkFehler(website)
      if (fehlerLink) throw new Error(fehlerLink)

      // 1. Logo ggf. hochladen / entfernen
      let pfad = logoPfad
      if (neuesLogo || logoEntfernen) pfad = null
      if (neuesLogo) pfad = await dateiHochladen('logos', 'partner', await bildVerkleinern(neuesLogo))

      // 2. Datensatz speichern
      const werte = {
        name: name.trim(),
        branche: leerZuNull(branche),
        website: leerZuNull(website),
        stufe: leerZuNull(stufe),
        status,
        notizen: leerZuNull(notizen),
        logo_pfad: pfad,
      }
      const { data, error } = istNeu
        ? await supabase.from('partner').insert(werte).select('id').single()
        : await supabase.from('partner').update(werte).eq('id', id).select('id').single()
      if (error) throw new Error(error.message)

      // 3. Altes Logo erst nach erfolgreichem Speichern löschen
      if (logoPfad && logoPfad !== pfad) await dateiLoeschen('logos', logoPfad)

      navigate(`/partner/${data.id}`)
    } catch (err) {
      setFehler((err as Error).message)
      setSpeichert(false)
    }
  }

  return (
    <form onSubmit={speichern} className="space-y-4">
      <h1 className="text-3xl">{istNeu ? 'Neuer Partner' : 'Partner bearbeiten'}</h1>
      <Fehler text={fehler} />

      <Karte>
        <div className="grid gap-4 sm:grid-cols-2">
          <Feld label="Name *" breit>
            <input required value={name} onChange={(e) => setName(e.target.value)} className={eingabe} />
          </Feld>
          <Feld label="Branche">
            <input value={branche} onChange={(e) => setBranche(e.target.value)} className={eingabe} />
          </Feld>
          <Feld label="Website">
            <input
              type="url"
              placeholder="https://…"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              className={eingabe}
            />
          </Feld>
          <Feld label="Stufe">
            <select value={stufe} onChange={(e) => setStufe(e.target.value)} className={eingabe}>
              <option value="">– keine –</option>
              {PARTNER_STUFEN.map((s) => (
                <option key={s.wert} value={s.wert}>
                  {s.wert}
                  {s.betrag ? ` (${s.betrag.toLocaleString('de-DE')} €)` : ''}
                </option>
              ))}
            </select>
          </Feld>
          <Feld label="Status">
            <select value={status} onChange={(e) => setStatus(e.target.value)} className={eingabe}>
              {PARTNER_STATUS.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </Feld>
          <Feld label="Notizen" breit>
            <textarea rows={4} value={notizen} onChange={(e) => setNotizen(e.target.value)} className={eingabe} />
          </Feld>
        </div>
      </Karte>

      <Karte titel="Logo">
        <div className="flex flex-wrap items-center gap-4">
          {logoPfad && !logoEntfernen && !neuesLogo && <Logo pfad={logoPfad} name={name || '?'} groesse="h-16 w-16" />}
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => setNeuesLogo(e.target.files?.[0] ?? null)}
            className="text-sm"
          />
          {logoPfad && !neuesLogo && (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={logoEntfernen} onChange={(e) => setLogoEntfernen(e.target.checked)} />
              Logo entfernen
            </label>
          )}
        </div>
        <p className="mt-2 text-xs text-gray-500">PNG, JPG oder WebP, max. 2 MB. Wird beim Hochladen automatisch verkleinert.</p>
      </Karte>

      <div className="flex gap-2">
        <button type="submit" disabled={speichert} className={knopfPrimaer}>
          {speichert ? 'Speichert …' : 'Speichern'}
        </button>
        <button type="button" onClick={() => navigate(-1)} className={knopfSekundaer}>
          Abbrechen
        </button>
      </div>
    </form>
  )
}
