-- =====================================================================
-- 0003_rechte.sql – Tabellenrechte für eingeloggte Nutzer
--
-- Hintergrund: Neuere Supabase-Projekte geben per SQL angelegte Tabellen
-- nicht automatisch für die API frei ("permission denied for table ...").
-- Hier werden die Rechte ausdrücklich vergeben.
--
-- Wichtig:
--   * Nur für die Rolle "authenticated" (eingeloggt), NICHT für "anon".
--   * Welche ZEILEN jemand sieht, regelt weiterhin die Row-Level-Security
--     (owner_id = auth.uid()). GRANT öffnet nur die Tür zur Tabelle.
--   * Neue Tabellen in späteren Migrationen brauchen ebenfalls ein GRANT.
-- =====================================================================

grant usage on schema public to authenticated;

grant select, insert, update, delete on
  public.partner,
  public.partner_kontakt,
  public.vertrag,
  public.athlet,
  public.athlet_kontakt,
  public.leistung,
  public.gegenleistung_sponsor
to authenticated;

grant select on public.fristen to authenticated;

-- Sicherheitshalber: anonyme Besucher haben keinerlei Zugriff
revoke all on
  public.partner,
  public.partner_kontakt,
  public.vertrag,
  public.athlet,
  public.athlet_kontakt,
  public.leistung,
  public.gegenleistung_sponsor,
  public.fristen
from anon;
