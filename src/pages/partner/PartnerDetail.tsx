import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { stufeLabel, type Partner, type PartnerKontakt, type Vertrag } from '../../lib/typen'
import { datum, euro, tageAbziehen } from '../../lib/format'
import { dateiLoeschen, dateiOeffnen } from '../../lib/dateien'
import { Fehler, Karte, knopfGefahr, knopfSekundaer, StatusBadge } from '../../components/Formular'
import { Logo } from '../../components/Logo'
import { KontaktBereich } from './KontaktBereich'

/** Letzter Tag, an dem noch gekündigt werden kann */
function letzterKuendigungstag(v: Vertrag): string | null {
  if (!v.ende || v.kuendigungsfrist_tage == null) return null
  return tageAbziehen(v.ende, v.kuendigungsfrist_tage)
}

export function PartnerDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [partner, setPartner] = useState<Partner | null>(null)
  const [kontakte, setKontakte] = useState<PartnerKontakt[]>([])
  const [vertraege, setVertraege] = useState<Vertrag[]>([])
  const [fehler, setFehler] = useState<string | null>(null)

  const laden = useCallback(async () => {
    const [p, k, v] = await Promise.all([
      supabase.from('partner').select('*').eq('id', id).single(),
      supabase
        .from('partner_kontakt')
        .select('*')
        .eq('partner_id', id)
        .order('ist_hauptkontakt', { ascending: false })
        .order('name'),
      supabase.from('vertrag').select('*').eq('partner_id', id).order('beginn', { ascending: false }),
    ])
    const err = p.error ?? k.error ?? v.error
    if (err) return setFehler(err.message)
    setPartner(p.data as Partner)
    setKontakte(k.data as PartnerKontakt[])
    setVertraege(v.data as Vertrag[])
  }, [id])

  useEffect(() => {
    laden()
  }, [laden])

  async function partnerLoeschen() {
    if (!partner) return
    if (!confirm(`Partner „${partner.name}“ mit allen Kontakten, Verträgen und Leistungen endgültig löschen?`)) return
    const { error } = await supabase.from('partner').delete().eq('id', partner.id)
    if (error) return setFehler(error.message)
    // Zugehörige Dateien aufräumen
    await dateiLoeschen('logos', partner.logo_pfad)
    for (const v of vertraege) await dateiLoeschen('vertraege', v.pdf_pfad)
    navigate('/partner')
  }

  if (fehler) return <Fehler text={fehler} />
  if (!partner) return <p className="text-gray-500">Lädt …</p>

  return (
    <div className="space-y-4">
      <Link to="/partner" className="text-sm text-gray-500 hover:text-gray-900">
        ← Alle Partner
      </Link>

      {/* Kopf */}
      <Karte>
        <div className="flex flex-wrap items-start gap-4">
          <Logo pfad={partner.logo_pfad} name={partner.name} groesse="h-16 w-16" />
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl text-lila">{partner.name}</h1>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-gray-600">
              <StatusBadge status={partner.status} />
              <span>{stufeLabel(partner.stufe)}</span>
              {partner.branche && <span>· {partner.branche}</span>}
            </div>
            {partner.website && (
              <a href={partner.website} target="_blank" rel="noreferrer" className="mt-1 block text-sm text-lila underline">
                {partner.website}
              </a>
            )}
          </div>
          <div className="flex gap-2">
            <Link to={`/partner/${partner.id}/bearbeiten`} className={knopfSekundaer}>
              Bearbeiten
            </Link>
          </div>
        </div>
        {partner.notizen && <p className="mt-4 whitespace-pre-wrap text-sm text-gray-700">{partner.notizen}</p>}
      </Karte>

      <KontaktBereich partnerId={partner.id} kontakte={kontakte} geaendert={laden} />

      {/* Verträge */}
      <Karte
        titel="Verträge"
        aktion={
          <Link to={`/partner/${partner.id}/vertrag/neu`} className="text-sm font-semibold text-tuerkis-dunkel">
            + Vertrag
          </Link>
        }
      >
        {vertraege.length === 0 && <p className="text-sm text-gray-500">Noch keine Verträge.</p>}
        <ul className="divide-y divide-gray-100">
          {vertraege.map((v) => (
            <li key={v.id} className="flex flex-wrap items-start justify-between gap-2 py-3 text-sm">
              <div className="space-y-0.5">
                <p className="font-semibold">
                  {v.typ}: {datum(v.beginn)} – {datum(v.ende)}
                </p>
                <p className="text-gray-600">
                  {euro(v.volumen_geld)}
                  {v.volumen_sach && ` + Sachleistung: ${v.volumen_sach}`}
                </p>
                {letzterKuendigungstag(v) && (
                  <p className="text-gray-600">
                    Kündigen bis {datum(letzterKuendigungstag(v))} ({v.kuendigungsfrist_tage} Tage Frist)
                  </p>
                )}
                {v.verlaengerungsoption && <p className="text-gray-600">Verlängerungsoption</p>}
              </div>
              <div className="flex gap-3">
                {v.pdf_pfad && (
                  <button onClick={() => dateiOeffnen('vertraege', v.pdf_pfad!)} className="text-lila underline">
                    PDF
                  </button>
                )}
                <Link to={`/vertrag/${v.id}`} className="text-gray-500 hover:text-gray-900">
                  Bearbeiten
                </Link>
              </div>
            </li>
          ))}
        </ul>
      </Karte>

      <div className="pt-4">
        <button onClick={partnerLoeschen} className={knopfGefahr}>
          Partner löschen
        </button>
      </div>
    </div>
  )
}
