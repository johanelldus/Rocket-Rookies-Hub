import {
  UNTERGRUENDE,
  WETTKAMPF_ARTEN,
  WETTKAMPF_KATEGORIEN,
  type Untergrund,
  type WettkampfArt,
  type WettkampfKategorie,
} from '../../lib/typen'
import { eingabe, Feld } from '../../components/Formular'

/** Kopfdaten eines Wettkampfs, wie sie im Formular bearbeitet werden */
export type MetaWerte = {
  datum: string
  name: string
  ort: string
  art: WettkampfArt
  untergrund: Untergrund
  kategorie: WettkampfKategorie
  auflage: string
  strafrunde_s: string
  notizen: string
}

export const LEERE_META: MetaWerte = {
  datum: '',
  name: '',
  ort: '',
  art: 'Sprint',
  untergrund: 'Ski',
  kategorie: 'Deutschlandpokal',
  auflage: 'ls',
  strafrunde_s: '',
  notizen: '',
}

/** Formularfelder für die Kopfdaten (wird bei Import, Neu und Bearbeiten verwendet) */
export function WettkampfMetaFelder({ werte, setze }: { werte: MetaWerte; setze: (w: MetaWerte) => void }) {
  const feld = (k: keyof MetaWerte) => (e: { target: { value: string } }) => setze({ ...werte, [k]: e.target.value })
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Feld label="Veranstaltung *">
        <input required value={werte.name} onChange={feld('name')} className={eingabe} />
      </Feld>
      <Feld label="Datum *">
        <input required type="date" value={werte.datum} onChange={feld('datum')} className={eingabe} />
      </Feld>
      <Feld label="Ort">
        <input value={werte.ort} onChange={feld('ort')} className={eingabe} />
      </Feld>
      <Feld label="Kategorie">
        <select value={werte.kategorie} onChange={feld('kategorie')} className={eingabe}>
          {WETTKAMPF_KATEGORIEN.map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
      </Feld>
      <Feld label="Wettkampfart">
        <select value={werte.art} onChange={feld('art')} className={eingabe}>
          {WETTKAMPF_ARTEN.map((a) => (
            <option key={a}>{a}</option>
          ))}
        </select>
      </Feld>
      <Feld label="Untergrund (Ski = Winter, sonst Sommer)">
        <select value={werte.untergrund} onChange={feld('untergrund')} className={eingabe}>
          {UNTERGRUENDE.map((u) => (
            <option key={u}>{u}</option>
          ))}
        </select>
      </Feld>
      <Feld label="Auflage (l = liegend, s = stehend)">
        <input
          placeholder="z. B. ls, lsls, llss"
          pattern="[lsLS]*"
          value={werte.auflage}
          onChange={feld('auflage')}
          className={eingabe}
        />
      </Feld>
      <Feld label="Strafrundenzeit in Sekunden (optional)">
        <input
          inputMode="decimal"
          placeholder="nachträglich eintragbar"
          value={werte.strafrunde_s}
          onChange={feld('strafrunde_s')}
          className={eingabe}
        />
      </Feld>
      <Feld label="Notizen" breit>
        <textarea rows={2} value={werte.notizen} onChange={feld('notizen')} className={eingabe} />
      </Feld>
    </div>
  )
}

/** Formularwerte → Datenbankzeile */
export function metaZuDb(w: MetaWerte) {
  const straf = w.strafrunde_s.trim() === '' ? null : Number(w.strafrunde_s.replace(',', '.'))
  if (straf !== null && Number.isNaN(straf)) throw new Error('Strafrundenzeit ist keine Zahl.')
  if (!/^[ls]*$/i.test(w.auflage.trim())) throw new Error('Auflage darf nur aus l und s bestehen.')
  return {
    datum: w.datum,
    name: w.name.trim(),
    ort: w.ort.trim() || null,
    art: w.art,
    untergrund: w.untergrund,
    kategorie: w.kategorie,
    auflage: w.auflage.trim().toLowerCase() || null,
    strafrunde_s: straf,
    notizen: w.notizen.trim() || null,
  }
}
