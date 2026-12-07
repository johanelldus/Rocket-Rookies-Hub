-- =====================================================================
-- 0007 – Lizenznummer und Ausweis-Gültigkeit entfernen (Datensparsamkeit)
--
-- ACHTUNG: Löscht die Spalten athlet.lizenznummer und
-- athlet.ausweis_gueltig_bis inklusive aller darin gespeicherten Werte.
-- Vorher ggf. ein Backup über "Export" ziehen.
-- =====================================================================

-- 1. View "fristen" ohne den Ausweis-Teil neu anlegen
--    (create or replace behält die Rechte aus 0003 bei)
create or replace view public.fristen
with (security_invoker = true)
as
  select v.ende                          as datum,
         'Vertragsende'                  as art,
         p.name || ' – ' || v.typ        as titel,
         p.id                            as partner_id,
         null::uuid                      as athlet_id,
         v.id                            as bezug_id
  from public.vertrag v
  join public.partner p on p.id = v.partner_id
  where v.ende is not null

  union all
  select v.ende - v.kuendigungsfrist_tage,
         'Kündigungsfrist',
         p.name || ' – letzter Kündigungstag',
         p.id, null, v.id
  from public.vertrag v
  join public.partner p on p.id = v.partner_id
  where v.ende is not null and v.kuendigungsfrist_tage is not null

  union all
  select l.faellig_am,
         'Leistung',
         p.name || ': ' || l.titel,
         p.id, l.athlet_id, l.id
  from public.leistung l
  join public.partner p on p.id = l.partner_id
  where l.faellig_am is not null and l.status <> 'erledigt'

  union all
  select g.faellig_am,
         'Gegenleistung Sponsor',
         p.name || ': ' || g.was,
         p.id, null, g.id
  from public.gegenleistung_sponsor g
  join public.vertrag v on v.id = g.vertrag_id
  join public.partner p on p.id = v.partner_id
  where g.faellig_am is not null and not g.eingegangen

  union all
  select n.naechster,
         'Geburtstag',
         a.vorname || ' ' || a.nachname || ' wird '
           || extract(year from age(n.naechster, a.geburtsdatum))::int,
         null, a.id, a.id
  from public.athlet a
  cross join lateral (
    select case
             when (a.geburtsdatum + make_interval(years => extract(year from age(current_date, a.geburtsdatum))::int))::date = current_date
               then current_date
             else (a.geburtsdatum + make_interval(years => extract(year from age(current_date, a.geburtsdatum))::int + 1))::date
           end as naechster
  ) n
  where a.aktiv and a.geburtsdatum is not null;

-- 2. Spalten löschen
alter table public.athlet drop column lizenznummer;
alter table public.athlet drop column ausweis_gueltig_bis;
