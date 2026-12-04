-- =====================================================================
-- 0004 – Erziehungsberechtigte/r kann zugleich Notfallkontakt sein
-- Statt die Person doppelt anzulegen, wird ein Häkchen gesetzt.
-- (Neue Spalte in bestehender Tabelle → vorhandene GRANTs gelten automatisch.)
-- =====================================================================

alter table public.athlet_kontakt
  add column ist_notfallkontakt boolean not null default false;

-- Häkchen nur bei Erziehungsberechtigten erlaubt
alter table public.athlet_kontakt
  add constraint notfallkontakt_nur_bei_erziehungsberechtigten
  check (not ist_notfallkontakt or typ = 'Erziehungsberechtigte/r');
