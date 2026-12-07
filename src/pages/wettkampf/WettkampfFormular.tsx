import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import type { Wettkampf } from '../../lib/typen'
import { Fehler, Karte, knopfGefahr, knopfPrimaer, knopfSekundaer } from '../../components/Formular'
import { LEERE_META, metaZuDb, WettkampfMetaFelder, type MetaWerte } from './WettkampfMeta'

/** Neu: /wettkaempfe/neu · Bearbeiten: /wettkaempfe/:id/bearbeiten */
export function WettkampfFormular() {
  const { id } = useParams()
  const navigate = useNavigate()
  const istNeu = !id
  const [meta, setMeta] = useState<MetaWerte>(LEERE_META)
  const [fehler, setFehler] = useState<string | null>(null)

  useEffect(() => {
    if (istNeu) return
    supabase
      .from('wettkampf')
      .select('*')
      .eq('id', id)
      .single()
      .then(({ data, error }) => {
        if (error) return setFehler(error.message)
        const w = data as Wettkampf
        setMeta({
          datum: w.datum,
          name: w.name,
          ort: w.ort ?? '',
          art: w.art,
          untergrund: w.untergrund,
          kategorie: w.kategorie,
          auflage: w.auflage ?? '',
          strafrunde_s: w.strafrunde_s?.toString().replace('.', ',') ?? '',
          notizen: w.notizen ?? '',
        })
      })
  }, [id, istNeu])

  async function speichern(e: FormEvent) {
    e.preventDefault()
    setFehler(null)
    try {
      const werte = metaZuDb(meta)
      const { data, error } = istNeu
        ? await supabase.from('wettkampf').insert({ ...werte, quelle: 'manuell' }).select('id').single()
        : await supabase.from('wettkampf').update(werte).eq('id', id).select('id').single()
      if (error) throw new Error(error.message)
      navigate(`/wettkaempfe/${data.id}`)
    } catch (err) {
      setFehler((err as Error).message)
    }
  }

  async function loeschen() {
    if (!confirm('Wettkampf mit allen Ergebnissen löschen?')) return
    const { error } = await supabase.from('wettkampf').delete().eq('id', id)
    if (error) return setFehler(error.message)
    navigate('/wettkaempfe')
  }

  return (
    <form onSubmit={speichern} className="space-y-4">
      <h1 className="text-3xl">{istNeu ? 'Neuer Wettkampf' : 'Wettkampf bearbeiten'}</h1>
      <Fehler text={fehler} />
      <Karte>
        <WettkampfMetaFelder werte={meta} setze={setMeta} />
      </Karte>
      <div className="flex flex-wrap gap-2">
        <button type="submit" className={knopfPrimaer}>
          Speichern
        </button>
        <button type="button" onClick={() => navigate(-1)} className={knopfSekundaer}>
          Abbrechen
        </button>
        {!istNeu && (
          <button type="button" onClick={loeschen} className={`${knopfGefahr} ml-auto`}>
            Wettkampf löschen
          </button>
        )}
      </div>
    </form>
  )
}
