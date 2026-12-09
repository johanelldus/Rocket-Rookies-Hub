-- =====================================================================
-- 0009 – Pressebereich
--
-- presse_ordner       frei verschachtelbare Ordner fürs Archiv
-- pressemitteilung    eine PM durchläuft Idee → … → veröffentlicht
--                     (Redaktionsplan = noch nicht veröffentlicht,
--                      Archiv = veröffentlicht). Der Text wird als
--                      einfacher Text gespeichert, die PDF nicht.
-- veroeffentlichung   Reporting: wann, wo, von wem etwas erschienen ist
--
-- Außerdem: View "fristen" um geplante Pressemitteilungen erweitert.
-- =====================================================================

-- 1. Aufzählungen
create type public.pm_status as enum ('Idee', 'in Arbeit', 'zur Freigabe', 'geplant', 'veröffentlicht');
create type public.medium_art as enum ('Print', 'Online', 'TV', 'Radio', 'Social Media', 'Sonstiges');

-- 2. Ordner (Unterordner über eltern_id; Löschen entfernt auch Unterordner)
create table public.presse_ordner (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),

  name        text not null check (length(trim(name)) > 0),
  eltern_id   uuid references public.presse_ordner (id) on delete cascade,
  check (eltern_id is null or eltern_id <> id)
);
create index on public.presse_ordner (eltern_id);

-- 3. Pressemitteilungen
create table public.pressemitteilung (
  id                 uuid primary key default gen_random_uuid(),
  owner_id           uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),

  titel              text not null check (length(trim(titel)) > 0),
  status             public.pm_status not null default 'Idee',
  anlass             text,          -- z. B. "2. Deutschlandpokal Arber"
  verantwortlich     text,          -- wer schreibt / gibt frei
  geplant_am         date,          -- Redaktionsplan: wann soll sie raus?
  veroeffentlicht_am date,          -- tatsächliches Datum (Archiv)
  ort                text,          -- aus der Zeile "Oberwiesenthal, den …"
  autor              text,
  text               text,          -- Inhalt; Format siehe src/lib/presse/text.ts
  ordner_id          uuid references public.presse_ordner (id) on delete set null,
  schlagworte        text,          -- kommagetrennt
  quelle             text,          -- z. B. Dateiname beim Import
  notizen            text
);
create index on public.pressemitteilung (ordner_id);
create index on public.pressemitteilung (status, geplant_am);

-- 4. Veröffentlichungen (Reporting / Medienresonanz)
create table public.veroeffentlichung (
  id                   uuid primary key default gen_random_uuid(),
  owner_id             uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),

  datum                date not null,
  medium               text not null check (length(trim(medium)) > 0), -- z. B. "Freie Presse"
  art                  public.medium_art not null default 'Print',
  titel                text,
  journalist           text,          -- wer hat geschrieben
  link                 text,
  nachweis_pfad        text,          -- Screenshot/PDF im Bucket "nachweise"
  pressemitteilung_id  uuid references public.pressemitteilung (id) on delete set null,
  notizen              text
);
create index on public.veroeffentlichung (datum);
create index on public.veroeffentlichung (pressemitteilung_id);

-- 5. updated_at, RLS, Rechte (wie bei allen Tabellen)
do $$
declare
  t text;
begin
  foreach t in array array['presse_ordner', 'pressemitteilung', 'veroeffentlichung']
  loop
    execute format(
      'create trigger setze_updated_at before update on public.%I
         for each row execute function public.setze_updated_at()', t);
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy "nur_eigene_zeilen" on public.%I
         for all to authenticated
         using (owner_id = (select auth.uid()))
         with check (owner_id = (select auth.uid()))', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('revoke all on public.%I from anon', t);
  end loop;
end;
$$;

-- 6. View "fristen" neu: wie 0007 + geplante Pressemitteilungen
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
  where a.aktiv and a.geburtsdatum is not null

  union all
  select pm.geplant_am,
         'Pressemitteilung',
         pm.titel || ' (' || pm.status::text || ')',
         null, null, pm.id
  from public.pressemitteilung pm
  where pm.geplant_am is not null and pm.status <> 'veröffentlicht';
