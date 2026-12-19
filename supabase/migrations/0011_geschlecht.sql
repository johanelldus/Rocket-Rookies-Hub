-- =====================================================================
-- 0011 – Geschlecht der Athlet/innen
--
-- Wird für die Wertungsklassen gebraucht (wie beim DSV):
--   Jugend I AK16 w/m, Jugend I AK17 w/m, Jugend II AK18/19 w/m.
-- Testwettkampf-Listen enthalten nur "AK18" ohne w/m – Platz, Teilnehmer
-- und Rückstände werden dort je AK + Geschlecht berechnet.
-- =====================================================================

alter table public.athlet
  add column geschlecht text check (geschlecht in ('w', 'm'));
